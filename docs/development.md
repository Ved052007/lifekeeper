# Development setup

Use Node.js 24, npm and a disposable development PostgreSQL database. Check every service target before starting. Local and preview configurations can point to live Supabase. Use a separate copy and credentials for testing.

## 1. Install and configure

```bash
git clone https://github.com/Ved052007/lifekeeper.git
cd lifekeeper
npm ci
```

For a fresh checkout, copy [.env.example](../.env.example) to `.env.local` with `Copy-Item .env.example .env.local` in PowerShell. Keep secrets out of Git.

| Setting | Development value |
| --- | --- |
| `NEXT_PUBLIC_APP_URL` | `http://localhost:3000` |
| `DATABASE_URL` | Application connection. For Supabase transaction pooling, use port 6543 with `pgbouncer=true`. |
| `DIRECT_URL` | Direct connection or session pooler for migrations, usually port 5432. Point both URLs at the same database. |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` | Matching Clerk test keys for sign-in. Without keys, development mode offers a signed-out preview. |
| `ENCRYPTION_KEY`, `CRON_SECRET` | Separate random secrets. Use at least 32 characters for the encryption key. |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | Supabase project settings for private storage. Keep the service role key on the server. |

## 2. Prepare a development database and storage

Confirm the database target before applying migrations. For an existing database, run the status command first and investigate any schema drift. These commands load `.env.local` explicitly for Prisma.

```bash
node --env-file=.env.local node_modules/prisma/build/index.js migrate status
# Review pending migrations and back up the isolated database before continuing.
node --env-file=.env.local node_modules/prisma/build/index.js migrate deploy
node --env-file=.env.local node_modules/prisma/build/index.js migrate status
```

When the shell supplies both URLs, use `npm run db:deploy` and `npm run db:status`. For Supabase Storage, run `node scripts/ensure-storage-bucket.mjs` to create a private `documents` bucket if missing. Check an existing bucket’s privacy settings separately.

## 3. Start the app and workers

Run `npm run dev` and open [the dashboard](http://localhost:3000/dashboard). Run `npm run dev:inngest` in a second terminal for background jobs. For optional OCR, follow the [Docling guide](../DOCLING_INTEGRATION.md).

## If the dashboard says “Failed to load dashboard data”

Open [the database health check](http://localhost:3000/api/v1/health).

- **503 unhealthy** — Check the database host and project status. If Supabase is paused, resume it and wait for restoration to finish. Retry the health check before reloading the dashboard. Starting Inngest cannot restore database connectivity.
- **200 healthy** — PostgreSQL answered a simple query. If the dashboard still fails, check the Clerk session, migration status and failed request in the Next.js terminal.

Restart the app after changing `.env.local`.

## Testing, Linting & Verification

Follow the [testing guide](testing/README.md) with synthetic fixtures and a disposable database. Use isolated settings with external provider keys unset. A production build needs synthetic Clerk configuration for this check.

```bash
# Unit & integration tests (Jest)
npm test -- --runInBand --silent

# Both TypeScript scopes, lint and offline retrieval
npm run type-check
npm run type-check:all
npm run lint
npm run eval:retrieval
npm run eval:retrieval -- --challenge
npm run eval:retrieval -- --holdout
npm run eval:retrieval -- --blind
npm run eval:retrieval -- --scale
# With cached models and the Python environment described in testing/retrieval.md
npm run eval:retrieval -- --learned --json --holdout

# Multi-tenant & persistence regression tests (Node + PGlite)
npm run test:regression

# Verify all 19 PostgreSQL migrations & RLS isolation (PGlite)
npm run test:migrations

# Production build (prisma generate + next build --webpack)
npm run build
```
