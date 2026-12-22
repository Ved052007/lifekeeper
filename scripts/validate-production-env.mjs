const required = [
  'DATABASE_URL', 'DIRECT_URL', 'ENCRYPTION_KEY', 'NEXT_PUBLIC_APP_URL',
  'CLERK_SECRET_KEY', 'NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY', 'CLERK_WEBHOOK_SECRET',
  'SUPABASE_SERVICE_ROLE_KEY', 'NEXT_PUBLIC_SUPABASE_URL',
  'PINECONE_API_KEY', 'PINECONE_INDEX_NAME', 'INNGEST_EVENT_KEY', 'INNGEST_SIGNING_KEY',
  'CRON_SECRET',
];

const billingKeys = ['STRIPE_SECRET_KEY', 'NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY', 'STRIPE_WEBHOOK_SECRET'];
const configured = key => Boolean(process.env[key]?.trim());
if (billingKeys.some(configured)) required.push(...billingKeys, 'INTERNAL_API_KEY');
if (process.env.DOCLING_ENABLED === 'true') required.push('DOCLING_SERVICE_URL', 'DOCLING_API_TOKEN');

const missing = required.filter(key => !configured(key));
if (missing.length) {
  console.error(`Missing production settings: ${missing.join(', ')}`);
  process.exitCode = 1;
}

if (
  (configured('NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY') && !process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY.startsWith('pk_live_')) ||
  (configured('CLERK_SECRET_KEY') && !process.env.CLERK_SECRET_KEY.startsWith('sk_live_'))
) {
  console.error('Use production Clerk keys before launch.');
  process.exitCode = 1;
}

if ((configured('STRIPE_SECRET_KEY') && !/^(sk|rk)_live_/.test(process.env.STRIPE_SECRET_KEY)) ||
    (configured('NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY') && !process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY.startsWith('pk_live_'))) {
  console.error('Use production Stripe keys before launch.');
  process.exitCode = 1;
}

for (const key of ['NEXT_PUBLIC_APP_URL', 'NEXT_PUBLIC_SUPABASE_URL', 'UPSTASH_REDIS_REST_URL',
  ...(process.env.DOCLING_ENABLED === 'true' ? ['DOCLING_SERVICE_URL'] : [])]) {
  if (!configured(key)) continue;
  const url = URL.canParse(process.env[key]) ? new URL(process.env[key]) : null;
  if (url?.protocol !== 'https:' || url.username || url.password) {
    console.error(`${key} must be an HTTPS URL without embedded credentials.`);
    process.exitCode = 1;
  }
}

if (process.env.ENCRYPTION_KEY && process.env.ENCRYPTION_KEY.length < 32) { console.error('ENCRYPTION_KEY must contain at least 32 characters.'); process.exitCode = 1; }

if (configured('UPSTASH_REDIS_REST_URL') !== configured('UPSTASH_REDIS_REST_TOKEN')) {
  console.error('Configure both Upstash settings, or omit both to use PostgreSQL rate limiting.'); process.exitCode = 1;
}
