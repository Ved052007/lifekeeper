import { NextRequest, NextResponse } from 'next/server';
import { timingSafeEqual } from 'crypto';
import { processDueReminders } from '@/lib/reminders/scheduler';

function safeSecretMatch(provided: string | null | undefined, expected: string): boolean {
  if (!provided) return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export async function GET(request: NextRequest) {
  try {
    const cronSecret = process.env.CRON_SECRET || process.env.INTERNAL_API_KEY;
    if (!cronSecret) {
      return NextResponse.json(
        { success: false, error: 'Cron authentication secret is not configured' },
        { status: 503 }
      );
    }

    const authHeader = request.headers.get('authorization');
    const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
    const apiKeyHeader = request.headers.get('x-api-key')?.trim() || null;

    if (!safeSecretMatch(bearerToken, cronSecret) && !safeSecretMatch(apiKeyHeader, cronSecret)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const orgId = request.nextUrl.searchParams.get('organizationId') || undefined;
    const dryRun = request.nextUrl.searchParams.get('dryRun') === 'true';

    const result = await processDueReminders({
      organizationId: orgId,
      dryRun,
    });

    return NextResponse.json(result);
  } catch (error) {
    console.error('CRON /api/v1/cron/process-reminders error:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to process reminders',
      },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  return GET(request);
}
