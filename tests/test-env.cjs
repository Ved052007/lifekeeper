process.env.NODE_ENV = process.env.NODE_ENV || 'test';
process.env.DATABASE_URL =
  process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/lifekeeper_test';
process.env.DIRECT_URL =
  process.env.DIRECT_URL || 'postgresql://postgres:postgres@localhost:5432/lifekeeper_test';
process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY =
  process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY || 'pk_test_ZXhhbXBsZS50ZXN0JA';
process.env.CLERK_SECRET_KEY = process.env.CLERK_SECRET_KEY || 'sk_test_lifekeeper_unit';
process.env.OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY || 'sk-or-test-key';
process.env.OPENROUTER_APP_NAME = process.env.OPENROUTER_APP_NAME || 'Lifekeeper';
process.env.OPENROUTER_SITE_URL = process.env.OPENROUTER_SITE_URL || 'https://lifekeeper.app';
process.env.OPENAI_API_KEY = process.env.OPENAI_API_KEY || 'sk-openai-test-key';
process.env.NEXT_PUBLIC_APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
