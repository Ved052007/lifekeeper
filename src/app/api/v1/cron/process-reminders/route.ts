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

    const params = request.nextUrl.searchParams;
    const orgId = params.get('organizationId')?.trim();
    if (orgId === '' || params.getAll('organizationId').length > 1 || params.getAll('dryRun').length > 1 ||
        Array.from(params.keys()).some(key => key !== 'organizationId' && key !== 'dryRun')) {
      return NextResponse.json({ error: 'Invalid reminder processing parameters' }, { status: 400 });
    }
    const flag = params.get('dryRun');
    if (flag !== null && flag !== 'true' && flag !== 'false') {
      return NextResponse.json({ error: 'Invalid dryRun value' }, { status: 400 });
    }
    const dryRun = flag === 'true';

    const result = await processDueReminders({
      organizationId: orgId,
      dryRun,
    });

    return NextResponse.json(result, { status: result.success ? 200 : 503 });
  } catch {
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
