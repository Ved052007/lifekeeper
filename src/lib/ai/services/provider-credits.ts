import { assertPlatformAdmin } from '@/lib/security/platform-admin';

const money = (value: number) => `$${value.toFixed(2)}`;
const amount = (value: unknown) => typeof value === 'number' && Number.isFinite(value) ? value : null;

async function accountJson(url: string, key: string) {
  try {
    const response = await fetch(url, { headers: { Authorization: `Bearer ${key}`, Accept: 'application/json' },
      cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(5000) });
    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  }
}

function creditState(provider: string, link: string, configured: boolean, amounts?: { balance?: string; used?: string; limit?: string }) {
  const status = !configured ? 'unconfigured' : amounts && Object.values(amounts).some(Boolean) ? 'available' : 'unknown';
  return { provider, link, available: status === 'available', status, ...amounts,
    ...(status === 'unconfigured' ? { message: 'API key not configured' } : {}),
    ...(status === 'unknown' ? { message: 'Balance unavailable. Check the provider dashboard.' } : {}) };
}

async function openAICredits() {
  const provider = 'OpenAI';
  const link = 'https://platform.openai.com/account/billing/overview';
  const key = process.env.OPENAI_API_KEY;
  if (!key) return creditState(provider, link, false);
  const day = new Date().toISOString().slice(0, 10);
  const [grants, subscription, usage] = await Promise.all([
    accountJson('https://api.openai.com/dashboard/billing/credit_grants', key),
    accountJson('https://api.openai.com/v1/dashboard/billing/subscription', key),
    accountJson(`https://api.openai.com/dashboard/billing/usage?start_date=${day.slice(0, 7)}-01&end_date=${day}`, key),
  ]);
  const granted = amount(grants?.total_granted);
  const grantUsed = amount(grants?.total_used);
  const monthlyUsage = amount(usage?.total_usage);
  const hardLimit = amount(subscription?.hard_limit_usd);
  return creditState(provider, link, true, {
    balance: granted !== null && grantUsed !== null ? money((granted - grantUsed) / 100) : undefined,
    used: monthlyUsage !== null ? money(monthlyUsage / 100) : grantUsed !== null ? money(grantUsed / 100) : undefined,
    limit: hardLimit !== null ? money(hardLimit) : granted !== null ? money(granted / 100) : undefined,
  });
}

async function openRouterCredits() {
  const provider = 'OpenRouter';
  const link = 'https://openrouter.ai/credits';
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) return creditState(provider, link, false);
  const result = await accountJson('https://openrouter.ai/api/v1/credits', key);
  const total = amount(result?.data?.total_credits);
  const used = amount(result?.data?.total_usage);
  if (total === null || used === null) return creditState(provider, link, true);
  return creditState(provider, link, true, { balance: money(total - used), used: money(used), limit: money(total) });
}

async function imageRouterCredits() {
  const provider = 'ImageRouter';
  const link = 'https://imagerouter.io/dashboard';
  const key = process.env.IMAGEROUTER_API_KEY;
  if (!key) return creditState(provider, link, false);
  const baseUrl = (process.env.IMAGEROUTER_BASE_URL || 'https://api.imagerouter.io').replace(/\/+$/, '');
  const result = await accountJson(`${baseUrl}/v1/account`, key);
  const balance = amount(result?.credits);
  return creditState(provider, link, true, balance === null ? undefined : { balance: `${balance} credits` });
}

export async function getProviderCredits(clerkId?: string | null) {
  assertPlatformAdmin(clerkId);
  const [openai, openrouter, imagerouter] = await Promise.all([openAICredits(), openRouterCredits(), imageRouterCredits()]);
  return { openai, openrouter, imagerouter };
}
