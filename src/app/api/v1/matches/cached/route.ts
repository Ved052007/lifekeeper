import { auth } from '@clerk/nextjs/server';

const headers = { 'Cache-Control': 'private, no-store' };

export async function GET() {
  const { userId } = await auth();
  if (!userId) return Response.json({ error: 'Unauthorized' }, { status: 401, headers });
  return Response.json(
    { code: 'FEATURE_RETIRED', error: 'Procurement matching has been retired.' },
    { status: 410, headers },
  );
}
