# Lifekeeper Deployment & Operations Guide

**Production deployment is blocked pending [staging verification](testing/verification.md#staging-checklist).** Keep development, staging and production projects separate. Use disposable data and mock credentials for local checks. Confirm all service targets before starting.

Before release, verify the deployed Clerk membership and revocation lifecycle, private storage and signed URL expiry, tenant-scoped vector cleanup, worker retry and cancellation, receipt of notifications, Stripe reconciliation and restore on a separately authorized staging project. Confirm alert routing and provider budgets. Preserve the previous build and a tested backup. Stop rollout on schema drift, unauthorized access, duplicate delivery or loss of source evidence. Exercise rollback on staging before the maintenance window.

This guide documents environment configuration, PostgreSQL setup, private document storage, AI provider configuration, background workers, and production deployment steps for Lifekeeper.

---

## 1. Environment Variables

Copy `.env.example` to `.env.local` (development) or configure the variables in your hosting platform's secret manager (production). Never commit real secrets to Git or prefix server-only secrets with `NEXT_PUBLIC_`.

### Required Core Variables

| Variable | Scope | Purpose |
| :--- | :--- | :--- |
| `DATABASE_URL` | Server | Pooled PostgreSQL connection string (Prisma runtime). |
| `DIRECT_URL` | Server | Direct PostgreSQL connection string (Prisma migrations / schema push). |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Client + Server | Clerk authentication publishable key. |
| `CLERK_SECRET_KEY` | Server | Clerk server-side session & user management key. |
| `CLERK_WEBHOOK_SECRET` | Server | Signing secret for the user provisioning webhook at `/api/v1/webhooks/clerk`. |
| `NEXT_PUBLIC_SUPABASE_URL` | Client + Server | Supabase project URL for private document storage. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Client + Server | Supabase anon key. |
| `SUPABASE_SERVICE_ROLE_KEY` | Server | Server-only service role key used by authenticated storage upload, download, and deletion routes. |
| `ENCRYPTION_KEY` | Server | A stable random secret of at least 32 characters. Keep the existing value when deploying against encrypted records. |
| `CRON_SECRET` | Server | Strong random token required in `Authorization: Bearer <CRON_SECRET>` or `x-cron-secret` headers for scheduled cron endpoints. |
| `PLATFORM_ADMIN_USER_IDS` (or `PLATFORM_ADMIN_CLERK_IDS`) | Server | Explicit comma-separated Clerk IDs allowed to use platform-wide diagnostics and operations. An empty allowlist grants no platform access. |
| `NEXT_PUBLIC_APP_URL` | Client + Server | Canonical public URL of the deployed Lifekeeper instance. |

### AI Provider & OCR Variables

| Variable | Scope | Purpose |
| :--- | :--- | :--- |
| `GEMINI_API_KEY` (or `GOOGLE_GENERATIVE_AI_API_KEY`) | Server | Primary Gemini API key for document intelligence extraction, multimodal OCR fallback, and grounded AI Life Assistant synthesis. |
| `OPENROUTER_API_KEY` | Server (Optional) | Secondary multi-model routing provider. |
| `OPENAI_API_KEY` | Server (Optional) | Optional OpenAI fallback/embeddings provider. |
| `DOCLING_ENABLED`, `DOCLING_SERVICE_URL`, `DOCLING_API_TOKEN` | Server (Optional) | Optional dedicated Docling OCR/PDF parsing microservice for scanned documents. |

### Background Jobs, Caching & Billing (Optional / Production Scale)

| Variable | Scope | Purpose |
| :--- | :--- | :--- |
| `INNGEST_EVENT_KEY`, `INNGEST_SIGNING_KEY` | Server | Event-driven background worker signing & dispatch (`/api/inngest`). |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Server | Distributed caching & multi-instance rate limiting. |
| `PINECONE_API_KEY`, `PINECONE_INDEX_NAME`, `PINECONE_ENVIRONMENT` | Server | Vector search configuration. The production preflight checks the API key and index name. |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, `INTERNAL_API_KEY` | Server / Client | Set the full group when enabling subscription billing and its reconciliation job. Stripe delivers events to `/api/v1/webhooks/stripe`. |
| `MAX_FILE_UPLOAD_SIZE` | Server | Check each endpoint and proxy limit. The Vault batch picker allows up to 50 MiB per file. |

---

## 2. Database Setup (PostgreSQL + Prisma)

**Do not use the existing local or preview database for test runs.** Confirm direct and pooled targets, migration status and drift in an isolated environment first. The 19th migration, `20261222090000_assistant_lexical_index`, adds two indexes on documents. A local PostgreSQL replay held ShareLock and blocked a concurrent update. Schedule an approved write window and test lock and statement timeouts on representative data before deployment. Back up both PostgreSQL and private originals. Restore into an isolated environment, compare document counts, file digests, access, evidence references and search plans, then rehearse reapplication. In case of failure pause rollout and inspect migration status and index validity before retry. The prior application can run with the added indexes retained.

1. Provision a managed PostgreSQL 15+ database (Neon, Supabase Postgres, Cloud SQL, or RDS) with SSL enabled (`?sslmode=require`).
2. Generate the Prisma client:
   ```bash
   npx prisma generate
   ```
3. **Committed SQL migrations.** The history under `prisma/migrations/` includes the baseline schema, browser-role revocations, rate limits, and `20261128102500_restore_life_records_schema`, which adds the missing personal-record tables, links, and document categories.
   If any of those objects were previously created outside the migration history, compare the database schema and privileges with the new migration on a staging copy before rollout. Reconcile any drift before applying it to that environment.
   Deploy migrations cleanly during CI/CD releases:
   ```bash
   npx prisma migrate deploy
   ```
   Verify migration replay, RLS isolation, and atomic rate-limit counters locally against an in-process PostgreSQL engine (`PGlite`):
   ```bash
   npm run test:migrations
   ```

---

## 3. Private Document Storage Setup

1. Create a **private** bucket named `documents` in Supabase Storage (never enable public read access).
2. All files are uploaded under strict tenant prefixes (`<organizationId>/...`) via the authenticated Vault route (`/api/v1/documents/upload`). The legacy upload route is retired.
3. Downloads are streamed exclusively through authenticated, tenant-verified API handlers (`/api/v1/documents/[id]/download`) with `Cache-Control: private, no-store` and safe `Content-Disposition` headers.
4. Set `SUPABASE_SERVICE_ROLE_KEY` in the server environment only. New production uploads require private storage. The development fallback lives in `src/lib/local-storage.ts`.

---

## 4. AI Provider Configuration

- Set `GEMINI_API_KEY` (or `GOOGLE_GENERATIVE_AI_API_KEY`) on the server.
- Document extraction sends source text and potentially file bytes to the configured processor. Treat extracted values and document text as untrusted. Confirm processing, data retention and redaction policies before enabling providers.
- Records are **never** created automatically from AI extraction without explicit user review and approval (`/api/v1/documents/[id]/intelligence/approve` and `/api/v1/documents/[id]/intelligence/convert`).
- If `GEMINI_API_KEY` is omitted, extraction falls back to deterministic local heuristics and assistant queries return grounded database summaries without LLM synthesis.

---

## 5. Background Workers & Scheduled Jobs

### Scheduled Cron Endpoints (Header-Authenticated Only)
Configure your scheduler to use the authentication header for each endpoint. Keep scheduler credentials in the secret manager.

| Endpoint | Method | Credential | Schedule and purpose |
| :--- | :--- | :--- | :--- |
| `/api/v1/cron/process-reminders` | `POST` | `Authorization: Bearer <CRON_SECRET>` | Every 15 minutes for due reminders and delivery history. |
| `/api/v1/cron/sync-subscriptions` | `GET` | `Authorization: Bearer <INTERNAL_API_KEY>` | Daily reconciliation when Stripe billing is enabled. |
| `/api/v1/cron/hard-delete` | `POST` | `Authorization: Bearer <CRON_SECRET>` | Daily purge of eligible soft-deleted accounts and their data after the grace period. |

These endpoints fail closed when their corresponding secret is absent.

### Inngest Background Processing
1. Configure `INNGEST_EVENT_KEY` and `INNGEST_SIGNING_KEY`.
2. Register `https://<your-domain>/api/inngest` in the Inngest dashboard for asynchronous document ingestion and indexing workflows.

---

## Retired procurement endpoints

Authenticated requests to `GET /api/v1/matches/cached` now return HTTP 410 with code `FEATURE_RETIRED`. The SAM.gov sync endpoint returns the same status for workspace owners and admins on GET and POST. Anonymous requests still return 401, and ordinary members still receive 403 from the sync endpoint. Remove scheduled requests and upstream integrations for these paths. The responses are private and non-cacheable. There is no replacement procurement endpoint.

## 6. Build, Verification & Production Deployment

Run the project checks from the locked dependencies. CI currently uses Node.js 24.

```bash
npm ci
npm run db:generate
npm run type-check
npm run type-check:all
npm run lint
npm test -- --runInBand --watch=false
npm run test:regression
npm run test:migrations
npm run eval:retrieval
npm run eval:retrieval -- --challenge
npm run eval:retrieval -- --holdout
npm run eval:retrieval -- --blind
npm run eval:retrieval -- --scale
npm run build
```

Run `npm run check:production-env` with the intended environment injected. It checks required values, live Clerk and configured Stripe key prefixes, HTTPS endpoint settings including enabled Docling and Upstash, and grouped secrets. Connectivity and permissions require an isolated staging smoke test. Keep production credentials out of test runs.

Before applying the lexical migration, compare migration history and index definitions, rehearse a restore and reserve a maintenance window. Index creation took a ShareLock and blocked a competing write in a local transaction. Stop on drift or excessive lock waits. Use an approved rollback plan that preserves source documents and matches the deployed query version. Recheck health, role isolation, ingestion, retrieval and delivery after rollout. No hosted rollout has been performed.

If hosting the standalone Next.js output, copy the build's `.next/static` and `public` directories into the corresponding locations under the emitted server directory, or serve them through the deployment platform. Start the emitted `server.js` with the intended runtime environment behind the hosting platform's HTTPS ingress.

### Pre-Launch Security Checklist
- [ ] Review the current npm advisories before rollout. The isolated production dependency audit after the parse5 update reported zero critical, zero high, 18 moderate and 3 low findings. [Known risks](testing/verification.md#known-risks-and-fixes).
- [x] Committed baseline Prisma SQL migration plus RLS & `pg_trgm` trigram search index migration under `prisma/migrations/`, verified via `npm run test:migrations`.
- [x] Implemented 3-tier distributed rate limiting in `src/lib/rate-limit.ts` (Upstash Redis `INCR`/`EXPIRE` -> atomic PostgreSQL `rate_limit_counters` UPSERT -> bounded in-memory fallback).
- [x] Persisted extended personal profile fields (`fullName`, `phone`, `emergencyContact`, `timezone`) server-side via authenticated `GET`/`PUT /api/v1/profile/personal` backed by `life_profiles`.
- [ ] Verify `NODE_ENV=production` so all `/api/debug/*` and `/api/test-env` routes return `404`.
- [ ] Check the deployed administrator allowlist against the people who need platform access.
- [ ] Confirm `documents` storage bucket is set to **Private** and configure `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` for ultra-low-latency multi-region rate limiting.
- [ ] Run an end-to-end smoke test against your live staging PostgreSQL + Clerk + Supabase + Gemini credentials before opening production traffic.
