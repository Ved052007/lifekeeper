process.env.NODE_ENV = process.env.NODE_ENV || 'test';
process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY = 'pk_test_ZXhhbXBsZS50ZXN0JA';
process.env.CLERK_SECRET_KEY = 'sk_test_lifekeeper_unit';
process.env.OPENROUTER_APP_NAME = 'Lifekeeper';
process.env.OPENROUTER_SITE_URL = 'https://lifekeeper.app';
process.env.NEXT_PUBLIC_APP_URL = 'http://localhost:3000';

// Ignore inherited integration credentials. Tests can explicitly opt into synthetic adapters.
process.env.DATABASE_URL = 'postgresql://postgres:postgres@127.0.0.1:1/lifekeeper_test';
process.env.DIRECT_URL = process.env.DATABASE_URL;
delete process.env.GOOGLE_GENERATIVE_AI_API_KEY;
delete process.env.GEMINI_API_KEY;
delete process.env.ASSISTANT_DENSE_SEARCH;
for (const key of Object.keys(process.env)) {
  if (/^(?:SUPABASE_|NEXT_PUBLIC_SUPABASE_|PINECONE_|INNGEST_|STRIPE_|RESEND_|UPSTASH_|REDIS_|ANTHROPIC_)/.test(key)) {
    delete process.env[key];
  }
}
process.env.OPENAI_API_KEY = 'sk-openai-test-key';
process.env.OPENROUTER_API_KEY = 'sk-or-test-key';
