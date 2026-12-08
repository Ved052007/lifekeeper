import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { checkRateLimit, rateLimitConfigs } from '@/lib/rate-limit';

const PersonalProfileUpdateSchema = z.object({
  fullName: z.string().trim().max(120).optional(),
  phone: z.string().trim().max(40).optional(),
  emergencyContact: z.string().trim().max(200).optional(),
  timezone: z.string().trim().max(64).optional(),
  primaryCurrency: z.string().trim().min(3).max(6).optional(),
});

interface StoredEmergencyMetadata {
  phone?: string;
  emergencyContact?: string;
  timezone?: string;
}

function parseProfileMetadata(raw: unknown): StoredEmergencyMetadata {
  if (!raw || typeof raw !== 'object') return {};
  const obj = raw as Record<string, unknown>;
  return {
    phone: typeof obj.phone === 'string' ? obj.phone : '',
    emergencyContact: typeof obj.emergencyContact === 'string' ? obj.emergencyContact : '',
    timezone: typeof obj.timezone === 'string' ? obj.timezone : 'UTC',
  };
}

export async function GET() {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const user = await db.user.findUnique({
      where: { clerkId: userId },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        organizationId: true,
      },
    });

    if (!user) {
      return NextResponse.json({ success: false, error: 'Account not found' }, { status: 404 });
    }

    const lifeProfile = await db.lifeProfile.findUnique({
      where: { userId: user.id },
      select: {
        id: true,
        emergencyData: true,
        primaryCurrency: true,
        updatedAt: true,
      },
    });

    const meta = parseProfileMetadata(lifeProfile?.emergencyData);
    const fullName = `${user.firstName || ''} ${user.lastName || ''}`.trim();

    return NextResponse.json({
      success: true,
      profile: {
        fullName,
        email: user.email,
        phone: meta.phone || '',
        emergencyContact: meta.emergencyContact || '',
        timezone: meta.timezone || 'UTC',
        primaryCurrency: lifeProfile?.primaryCurrency || 'USD',
        updatedAt: lifeProfile?.updatedAt?.toISOString() ?? null,
      },
    });
  } catch (error) {
    console.error('Failed to fetch personal profile:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to load profile' },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const rl = await checkRateLimit(request, rateLimitConfigs.api, 'personal-profile');
    if (!rl.success) {
      return NextResponse.json(
        { success: false, error: 'Too many requests' },
        { status: 429, headers: rl.headers }
      );
    }

    const user = await db.user.findUnique({
      where: { clerkId: userId },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        organizationId: true,
      },
    });

    if (!user) {
      return NextResponse.json({ success: false, error: 'Account not found' }, { status: 404 });
    }

    const body = await request.json();
    const parsed = PersonalProfileUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: 'Invalid profile fields' },
        { status: 400 }
      );
    }

    const { fullName, phone, emergencyContact, timezone, primaryCurrency } = parsed.data;

    // Update first/last name on User record if provided
    if (fullName !== undefined && fullName.length > 0) {
      const parts = fullName.split(/\s+/);
      const firstName = parts[0] || user.firstName;
      const lastName = parts.slice(1).join(' ') || null;
      await db.user.update({
        where: { id: user.id },
        data: { firstName, lastName },
      });
    }

    const existing = await db.lifeProfile.findUnique({
      where: { userId: user.id },
      select: { emergencyData: true, primaryCurrency: true },
    });

    const existingObj =
      existing?.emergencyData && typeof existing.emergencyData === 'object'
        ? (existing.emergencyData as Record<string, unknown>)
        : {};

    const nextEmergencyData = {
      ...existingObj,
      ...(phone !== undefined ? { phone } : {}),
      ...(emergencyContact !== undefined ? { emergencyContact } : {}),
      ...(timezone !== undefined ? { timezone } : {}),
    };

    const saved = await db.lifeProfile.upsert({
      where: { userId: user.id },
      create: {
        userId: user.id,
        organizationId: user.organizationId,
        emergencyData: nextEmergencyData,
        primaryCurrency: primaryCurrency || 'USD',
      },
      update: {
        emergencyData: nextEmergencyData,
        ...(primaryCurrency ? { primaryCurrency } : {}),
      },
      select: {
        emergencyData: true,
        primaryCurrency: true,
        updatedAt: true,
      },
    });

    const meta = parseProfileMetadata(saved.emergencyData);

    return NextResponse.json({
      success: true,
      profile: {
        fullName: fullName || `${user.firstName || ''} ${user.lastName || ''}`.trim(),
        email: user.email,
        phone: meta.phone || '',
        emergencyContact: meta.emergencyContact || '',
        timezone: meta.timezone || 'UTC',
        primaryCurrency: saved.primaryCurrency,
        updatedAt: saved.updatedAt.toISOString(),
      },
    });
  } catch (error) {
    console.error('Failed to update personal profile:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to save profile' },
      { status: 500 }
    );
  }
}
