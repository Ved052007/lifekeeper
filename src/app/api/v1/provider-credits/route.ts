import { NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { getProviderCredits } from '@/lib/ai/services/provider-credits';
import { assertPlatformAdmin, PlatformAccessError } from '@/lib/security/platform-admin';

const headers = { 'Cache-Control': 'private, no-store' };

export async function GET() {
  try {
    const { userId } = await auth();
    assertPlatformAdmin(userId);
    return NextResponse.json({ success: true, credits: await getProviderCredits(userId) }, { headers });
  } catch (error) {
    if (error instanceof PlatformAccessError) {
      return NextResponse.json({ success: false, error: error.message }, { status: error.status, headers });
    }
    console.error('Provider credit lookup failed');
    return NextResponse.json({ success: false, error: 'Failed to fetch credits' }, { status: 500, headers });
  }
}
