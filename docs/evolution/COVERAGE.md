# Coverage ledger

Working tree based on 7f3e04e. git ls-files returned 1429 paths. Indexed 1365 text files including 1290 parsed JS/TS modules. 216 convention roots and 544 paths in their static local import closure. Static scans extract declarations and imports. They do not establish runtime behavior or manual review. Conventional root detection, literal imports and extension resolution are approximate. Dynamic strings, configuration, externally invoked APIs, SQL, deployment hooks, type-only edges and tests limit dead-code inference. See ASSESSMENT.md for the narrower manual traces. Secrets, original uploads, Git internals, dependency trees and generated build caches are outside the inventory. Binary media and unrecognized formats are listed only.

| Working-tree path | Inspection | Inferred app import path |
|---|---|---|
| `.env.example` | Inventory only | — |
| `.github/FUNDING.yml` | Text indexed, 16 lines | — |
| `.github/workflows/validation.yml` | Text indexed, 61 lines | — |
| `.gitignore` | Inventory only | — |
| `AGENTS.md` | Text indexed, 19 lines | — |
| `CHANGELOG.md` | Text indexed, 50 lines | — |
| `CONTRIBUTING.md` | Text indexed, 167 lines | — |
| `DOCLING_INTEGRATION.md` | Text indexed, 450 lines | — |
| `LICENSE` | Inventory only | — |
| `README.md` | Text indexed, 346 lines | — |
| `bun.lock` | Inventory only | — |
| `check-inngest.cjs` | Static module scan, 0 local imports | unresolved |
| `components.json` | Text indexed, 18 lines | — |
| `docs/DEPLOYMENT.md` | Text indexed, 133 lines | — |
| `docs/audit-upgrade.md` | Text indexed, 102 lines | — |
| `docs/engineering/CODEBASE_MAP.md` | Text indexed, 106 lines | — |
| `docs/engineering/DECISIONS.md` | Text indexed, 60 lines | — |
| `docs/engineering/DESIGN_DIRECTION.md` | Text indexed, 135 lines | — |
| `docs/engineering/EXECUTION_STATE.md` | Text indexed, 27 lines | — |
| `docs/engineering/FEATURE_MATRIX.md` | Text indexed, 110 lines | — |
| `docs/engineering/FINAL_AUDIT.md` | Text indexed, 51 lines | — |
| `docs/engineering/ISSUES.md` | Text indexed, 167 lines | — |
| `docs/engineering/MASTER_PLAN.md` | Text indexed, 972 lines | — |
| `docs/engineering/PERFORMANCE.md` | Text indexed, 138 lines | — |
| `docs/engineering/VERIFICATION.md` | Text indexed, 379 lines | — |
| `docs/engineering/baseline/landing-desktop.png` | Inventory only | — |
| `docs/engineering/baseline/landing-mobile.png` | Inventory only | — |
| `docs/engineering/baseline/showcase-desktop.png` | Inventory only | — |
| `docs/engineering/baseline/sign-in-desktop.png` | Inventory only | — |
| `docs/engineering/loop-10/desktop.png` | Inventory only | — |
| `docs/engineering/loop-10/mobile.png` | Inventory only | — |
| `docs/engineering/loop-11/desktop.png` | Inventory only | — |
| `docs/engineering/loop-11/mobile.png` | Inventory only | — |
| `docs/engineering/loop-12/comparison.png` | Inventory only | — |
| `docs/engineering/loop-16/landing-mobile.png` | Inventory only | — |
| `docs/engineering/loop-2/desktop-dark.png` | Inventory only | — |
| `docs/engineering/loop-2/desktop-light.png` | Inventory only | — |
| `docs/engineering/loop-2/mobile-inspector.png` | Inventory only | — |
| `docs/engineering/loop-2/mobile-light.png` | Inventory only | — |
| `docs/engineering/loop-2/tablet-light.png` | Inventory only | — |
| `docs/engineering/loop-3/assistant-mobile.png` | Inventory only | — |
| `docs/engineering/loop-3/calendar-tablet.png` | Inventory only | — |
| `docs/engineering/loop-3/document-desktop.png` | Inventory only | — |
| `docs/engineering/loop-3/onboarding-step-mobile-dark.png` | Inventory only | — |
| `docs/engineering/loop-3/overview-desktop.png` | Inventory only | — |
| `docs/engineering/loop-3/preview-mobile.png` | Inventory only | — |
| `docs/engineering/loop-3/records-tablet.png` | Inventory only | — |
| `docs/engineering/loop-3/search-mobile.png` | Inventory only | — |
| `docs/engineering/loop-3/settings-mobile-dark.png` | Inventory only | — |
| `docs/engineering/loop-3/sign-up-mobile.png` | Inventory only | — |
| `docs/engineering/loop-3/timeline-mobile.png` | Inventory only | — |
| `docs/engineering/loop-3/vault-mobile.png` | Inventory only | — |
| `docs/engineering/loop-5/accepted-mobile.png` | Inventory only | — |
| `docs/engineering/loop-5/review-desktop.png` | Inventory only | — |
| `docs/engineering/loop-5/review-mobile.png` | Inventory only | — |
| `docs/engineering/loop-6/vehicle-desktop.png` | Inventory only | — |
| `docs/engineering/loop-6/vehicle-mobile.png` | Inventory only | — |
| `docs/engineering/loop-7/desktop.png` | Inventory only | — |
| `docs/engineering/loop-7/mobile.png` | Inventory only | — |
| `docs/engineering/loop-8/desktop.png` | Inventory only | — |
| `docs/engineering/loop-8/mobile.png` | Inventory only | — |
| `docs/engineering/loop-9/desktop.png` | Inventory only | — |
| `docs/engineering/loop-9/mobile.png` | Inventory only | — |
| `env.production.example` | Inventory only | — |
| `eslint.config.mjs` | Static module scan, 0 local imports | unresolved |
| `jest.config.cjs` | Static module scan, 0 local imports | unresolved |
| `next.config.mjs` | Static module scan, 0 local imports | unresolved |
| `package-lock.json` | Inventory only | — |
| `package.json` | Text indexed, 206 lines | — |
| `postcss.config.mjs` | Static module scan, 0 local imports | unresolved |
| `prisma/migrations/20261006000000_initial_schema/migration.sql` | Text indexed, 1233 lines | — |
| `prisma/migrations/20261006010000_billing_event_processing_lease/migration.sql` | Text indexed, 38 lines | — |
| `prisma/migrations/20261006020000_generic_audit_events/migration.sql` | Text indexed, 6 lines | — |
| `prisma/migrations/20261006030000_saved_search_contract/migration.sql` | Text indexed, 66 lines | — |
| `prisma/migrations/20261006040000_incident_acknowledgment/migration.sql` | Text indexed, 6 lines | — |
| `prisma/migrations/20261006050000_server_only_tables/migration.sql` | Text indexed, 22 lines | — |
| `prisma/migrations/20261006060000_database_rate_limits/migration.sql` | Text indexed, 17 lines | — |
| `prisma/migrations/20261128102500_restore_life_records_schema/migration.sql` | Text indexed, 352 lines | — |
| `prisma/migrations/20261128120000_connected_life_graph/migration.sql` | Text indexed, 122 lines | — |
| `prisma/migrations/20261129120000_document_comparisons/migration.sql` | Text indexed, 20 lines | — |
| `prisma/migrations/20261129130000_life_insights/migration.sql` | Text indexed, 19 lines | — |
| `prisma/migrations/20261129140000_life_actions/migration.sql` | Text indexed, 16 lines | — |
| `prisma/migrations/20261129150000_life_readiness/migration.sql` | Text indexed, 30 lines | — |
| `prisma/migrations/20261129160000_life_evidence_packs/migration.sql` | Text indexed, 49 lines | — |
| `prisma/migrations/migration_lock.toml` | Inventory only | — |
| `prisma/schema.prisma` | Text indexed, 2209 lines | — |
| `prisma/seed.ts` | Static module scan, 0 local imports | unresolved |
| `public/apple-touch-icon.png` | Inventory only | — |
| `public/assets/aistudio/image_02aecbab.png` | Inventory only | — |
| `public/assets/aistudio/image_340c4431.png` | Inventory only | — |
| `public/assets/aistudio/image_6374c9fc.png` | Inventory only | — |
| `public/assets/aistudio/image_6c0e1549.png` | Inventory only | — |
| `public/assets/aistudio/image_78d78c09.png` | Inventory only | — |
| `public/debug-subscription.html` | Inventory only | — |
| `public/favicon-16x16.png` | Inventory only | — |
| `public/favicon-32x32.png` | Inventory only | — |
| `public/favicon.ico` | Inventory only | — |
| `public/favicon.png` | Inventory only | — |
| `public/images/placeholder.svg` | Inventory only | — |
| `public/pdf-worker/pdf.worker.min.mjs` | Static module scan, 0 local imports | unresolved |
| `public/site.webmanifest` | Inventory only | — |
| `scripts/README.md` | Text indexed, 192 lines | — |
| `scripts/add-ai-rate-limiting.md` | Text indexed, 97 lines | — |
| `scripts/cleanup-git-secrets.sh` | Text indexed, 109 lines | — |
| `scripts/ensure-storage-bucket.mjs` | Static module scan, 0 local imports | unresolved |
| `scripts/fix-admin-auth.sh` | Text indexed, 36 lines | — |
| `scripts/fix-supabase-pooling.sh` | Text indexed, 134 lines | — |
| `scripts/seed-lifekeeper-vault.mjs` | Static module scan, 0 local imports | unresolved |
| `scripts/setup-production-db.sh` | Text indexed, 73 lines | — |
| `scripts/setup-supabase-storage.sh` | Text indexed, 160 lines | — |
| `scripts/setup-vercel.sh` | Text indexed, 308 lines | — |
| `scripts/start-inngest.mjs` | Static module scan, 0 local imports | unresolved |
| `scripts/start-inngest.ps1` | Text indexed, 28 lines | — |
| `scripts/start-inngest.sh` | Text indexed, 25 lines | — |
| `scripts/test-db.mjs` | Static module scan, 0 local imports | unresolved |
| `scripts/test-migrations.mjs` | Static module scan, 0 local imports | unresolved |
| `scripts/validate-env-keys.mjs` | Static module scan, 0 local imports | unresolved |
| `scripts/validate-production-env.mjs` | Static module scan, 0 local imports | unresolved |
| `services/docling-api/.dockerignore` | Inventory only | — |
| `services/docling-api/Dockerfile` | Inventory only | — |
| `services/docling-api/README.md` | Text indexed, 124 lines | — |
| `services/docling-api/entrypoint.sh` | Text indexed, 26 lines | — |
| `services/docling-api/main.py` | Text indexed, 381 lines | — |
| `services/docling-api/requirements.txt` | Text indexed, 16 lines | — |
| `services/docling-api/start.mjs` | Static module scan, 0 local imports | unresolved |
| `services/docling-api/start.ps1` | Text indexed, 30 lines | — |
| `services/docling-api/start.sh` | Text indexed, 62 lines | — |
| `setup.sh` | Text indexed, 55 lines | — |
| `src/api.ts` | Static module scan, 0 local imports, exports BaseApiResponse, ApiSuccessResponse, ApiErrorResponse, PaginatedResponse, ApiErrorCode | unresolved |
| `src/app/api/ai/command/route.ts` | Static module scan, 4 local imports, exports POST | entry |
| `src/app/api/ai/copilot/route.ts` | Static module scan, 3 local imports, exports POST | entry |
| `src/app/api/debug/clear-cache/route.ts` | Static module scan, 1 local imports, exports POST, GET | entry |
| `src/app/api/debug/database-state/route.ts` | Static module scan, 2 local imports, exports GET | entry |
| `src/app/api/debug/user-org/route.ts` | Static module scan, 2 local imports, exports GET | entry |
| `src/app/api/docling/[...path]/route.ts` | Static module scan, 0 local imports, exports runtime, dynamic, GET, POST, PUT | entry |
| `src/app/api/inngest/route.ts` | Static module scan, 2 local imports, exports { GET, POST, PUT } | entry |
| `src/app/api/test-env/route.ts` | Static module scan, 1 local imports, exports GET | entry |
| `src/app/api/uploadthing/route.ts` | Static module scan, 1 local imports, exports { GET, POST } | entry |
| `src/app/api/v1/account/delete/cancel/route.ts` | Static module scan, 3 local imports, exports POST | entry |
| `src/app/api/v1/account/delete/route.ts` | Static module scan, 3 local imports, exports POST, GET | entry |
| `src/app/api/v1/account/export/route.ts` | Static module scan, 2 local imports, exports GET | entry |
| `src/app/api/v1/admin/config/route.ts` | Static module scan, 3 local imports, exports GET, PUT, POST | entry |
| `src/app/api/v1/admin/error-config/route.ts` | Static module scan, 3 local imports, exports GET, PUT, DELETE | entry |
| `src/app/api/v1/admin/error-config/validate/route.ts` | Static module scan, 3 local imports, exports POST | entry |
| `src/app/api/v1/admin/namespaces/health/route.ts` | Static module scan, 3 local imports, exports GET | entry |
| `src/app/api/v1/admin/namespaces/route.ts` | Static module scan, 3 local imports, exports GET, POST, DELETE | entry |
| `src/app/api/v1/admin/organizations/route.ts` | Static module scan, 2 local imports, exports GET | entry |
| `src/app/api/v1/admin/pricing-plans/route.ts` | Static module scan, 6 local imports, exports GET, POST, PUT, DELETE | entry |
| `src/app/api/v1/admin/security/alerts/route.ts` | Static module scan, 2 local imports, exports GET, PATCH | entry |
| `src/app/api/v1/admin/security/dashboard/route.ts` | Static module scan, 4 local imports, exports GET | entry |
| `src/app/api/v1/admin/sync/sam-gov/route.ts` | Static module scan, 1 local imports, exports POST, GET | entry |
| `src/app/api/v1/ai/ab-testing/execute/route.ts` | Static module scan, 3 local imports, exports POST | entry |
| `src/app/api/v1/ai/ab-testing/metrics/route.ts` | Static module scan, 1 local imports, exports GET | entry |
| `src/app/api/v1/ai/ab-testing/variant/route.ts` | Static module scan, 2 local imports, exports POST | entry |
| `src/app/api/v1/ai/analytics/real-time/route.ts` | Static module scan, 5 local imports, exports GET, POST | entry |
| `src/app/api/v1/ai/analytics/route.ts` | Static module scan, 4 local imports, exports GET, POST | entry |
| `src/app/api/v1/ai/assistant/route.ts` | Static module scan, 7 local imports, exports POST | entry |
| `src/app/api/v1/ai/chat/route.ts` | Static module scan, 5 local imports, exports POST | entry |
| `src/app/api/v1/ai/config/route.ts` | Static module scan, 3 local imports, exports GET, PUT, POST | entry |
| `src/app/api/v1/ai/document-chat/route.ts` | Static module scan, 12 local imports, exports POST | entry |
| `src/app/api/v1/ai/enhanced-chat/route.ts` | Static module scan, 8 local imports, exports POST | entry |
| `src/app/api/v1/ai/feature-flags/route.ts` | Static module scan, 2 local imports, exports GET, PUT, POST | entry |
| `src/app/api/v1/ai/generate-content/route.ts` | Static module scan, 6 local imports, exports POST | entry |
| `src/app/api/v1/ai/health/route.ts` | Static module scan, 3 local imports, exports GET, POST | entry |
| `src/app/api/v1/ai/media/estimate/route.ts` | Static module scan, 6 local imports, exports POST | entry |
| `src/app/api/v1/ai/media/route.ts` | Static module scan, 8 local imports, exports POST, GET | entry |
| `src/app/api/v1/ai/models/all/route.ts` | Static module scan, 0 local imports, exports GET, POST | entry |
| `src/app/api/v1/ai/providers/[providerId]/models/route.ts` | Static module scan, 6 local imports, exports GET, POST | entry |
| `src/app/api/v1/ai/providers/imagerouter/models/route.ts` | Static module scan, 4 local imports, exports GET, POST | entry |
| `src/app/api/v1/api-keys/[keyId]/rotate/route.ts` | Static module scan, 5 local imports, exports POST | entry |
| `src/app/api/v1/api-keys/[keyId]/route.ts` | Static module scan, 5 local imports, exports GET, DELETE | entry |
| `src/app/api/v1/api-keys/route.ts` | Static module scan, 6 local imports, exports GET, POST | entry |
| `src/app/api/v1/audit-logs/[id]/route.ts` | Static module scan, 1 local imports, exports GET | entry |
| `src/app/api/v1/audit-logs/correlation/[correlationId]/route.ts` | Static module scan, 1 local imports, exports GET | entry |
| `src/app/api/v1/audit-logs/export/route.ts` | Static module scan, 1 local imports, exports POST | entry |
| `src/app/api/v1/audit-logs/route.ts` | Static module scan, 1 local imports, exports GET | entry |
| `src/app/api/v1/audit-logs/summary/route.ts` | Static module scan, 1 local imports, exports GET | entry |
| `src/app/api/v1/audit/compliance-report/route.ts` | Static module scan, 3 local imports, exports GET | entry |
| `src/app/api/v1/billing/complete-fix/route.ts` | Static module scan, 6 local imports, exports POST | entry |
| `src/app/api/v1/billing/debug/route.ts` | Static module scan, 3 local imports, exports GET | entry |
| `src/app/api/v1/billing/fix-subscriptions/route.ts` | Static module scan, 6 local imports, exports POST | entry |
| `src/app/api/v1/billing/invoices/route.ts` | Static module scan, 3 local imports, exports GET | entry |
| `src/app/api/v1/billing/portal/route.ts` | Static module scan, 3 local imports, exports POST | entry |
| `src/app/api/v1/billing/subscription/route.ts` | Static module scan, 10 local imports, exports GET, POST, PATCH | entry |
| `src/app/api/v1/billing/subscription/validate/route.ts` | Static module scan, 3 local imports, exports POST, GET | entry |
| `src/app/api/v1/billing/sync/route.ts` | Static module scan, 4 local imports, exports POST | entry |
| `src/app/api/v1/billing/usage/analytics/route.ts` | Static module scan, 2 local imports, exports GET | entry |
| `src/app/api/v1/billing/usage/audit/route.ts` | Static module scan, 3 local imports, exports GET, POST | entry |
| `src/app/api/v1/billing/usage/bulk/route.ts` | Static module scan, 2 local imports, exports POST | entry |
| `src/app/api/v1/billing/usage/check/route.ts` | Static module scan, 4 local imports, exports GET, POST | entry |
| `src/app/api/v1/billing/usage/migrate/route.ts` | Static module scan, 3 local imports, exports POST, GET | entry |
| `src/app/api/v1/billing/usage/route.ts` | Static module scan, 5 local imports, exports GET, POST | entry |
| `src/app/api/v1/cache/health/route.ts` | Static module scan, 4 local imports, exports GET | entry |
| `src/app/api/v1/cache/invalidate/route.ts` | Static module scan, 2 local imports, exports POST, DELETE | entry |
| `src/app/api/v1/cache/stats/route.ts` | Static module scan, 1 local imports, exports GET, DELETE | entry |
| `src/app/api/v1/checkout/route.ts` | Static module scan, 3 local imports, exports POST | entry |
| `src/app/api/v1/conversations/[id]/route.ts` | Static module scan, 3 local imports, exports GET, PUT, DELETE | entry |
| `src/app/api/v1/conversations/route.ts` | Static module scan, 3 local imports, exports GET, POST | entry |
| `src/app/api/v1/cost-analytics/route.ts` | Static module scan, 2 local imports, exports GET | entry |
| `src/app/api/v1/cron/hard-delete/route.ts` | Static module scan, 3 local imports, exports POST, GET | entry |
| `src/app/api/v1/cron/process-reminders/route.ts` | Static module scan, 1 local imports, exports GET, POST | entry |
| `src/app/api/v1/cron/sync-subscriptions/route.ts` | Static module scan, 3 local imports, exports GET, POST | entry |
| `src/app/api/v1/csrf/route.ts` | Static module scan, 3 local imports, exports GET, POST, PUT, PATCH, DELETE | entry |
| `src/app/api/v1/dashboard/navigation/route.ts` | Static module scan, 2 local imports, exports GET | entry |
| `src/app/api/v1/dashboard/overview/route.ts` | Static module scan, 3 local imports, exports GET | entry |
| `src/app/api/v1/diagnostics/storage/route.ts` | Static module scan, 3 local imports, exports GET | entry |
| `src/app/api/v1/docs/route.ts` | Static module scan, 1 local imports, exports GET | entry |
| `src/app/api/v1/documents/[id]/analysis/route.ts` | Static module scan, 2 local imports, exports PATCH | entry |
| `src/app/api/v1/documents/[id]/analyze/route.ts` | Static module scan, 6 local imports, exports POST | entry |
| `src/app/api/v1/documents/[id]/cancel/route.ts` | Static module scan, 4 local imports, exports POST | entry |
| `src/app/api/v1/documents/[id]/content/route.ts` | Static module scan, 2 local imports, exports PATCH | entry |
| `src/app/api/v1/documents/[id]/download/route.ts` | Static module scan, 4 local imports, exports GET | entry |
| `src/app/api/v1/documents/[id]/entities/route.ts` | Static module scan, 4 local imports, exports GET, POST | entry |
| `src/app/api/v1/documents/[id]/fields/route.ts` | Static module scan, 4 local imports, exports PATCH | entry |
| `src/app/api/v1/documents/[id]/force-complete/route.ts` | Static module scan, 1 local imports | entry |
| `src/app/api/v1/documents/[id]/intelligence/approve/route.ts` | Static module scan, 4 local imports, exports POST | entry |
| `src/app/api/v1/documents/[id]/intelligence/convert/route.ts` | Static module scan, 3 local imports, exports POST | entry |
| `src/app/api/v1/documents/[id]/intelligence/reject/route.ts` | Static module scan, 4 local imports, exports POST | entry |
| `src/app/api/v1/documents/[id]/intelligence/route.ts` | Static module scan, 8 local imports, exports GET, POST | entry |
| `src/app/api/v1/documents/[id]/minimal-analysis/route.ts` | Static module scan, 7 local imports, exports POST | entry |
| `src/app/api/v1/documents/[id]/no-ai-analysis/route.ts` | Static module scan, 4 local imports, exports POST | entry |
| `src/app/api/v1/documents/[id]/permissions/route.ts` | Static module scan, 3 local imports, exports GET, POST, DELETE | entry |
| `src/app/api/v1/documents/[id]/process/basic/route.ts` | Static module scan, 7 local imports, exports POST | entry |
| `src/app/api/v1/documents/[id]/process/full/route.ts` | Static module scan, 6 local imports, exports POST | entry |
| `src/app/api/v1/documents/[id]/process/route.ts` | Static module scan, 8 local imports, exports POST, GET | entry |
| `src/app/api/v1/documents/[id]/route.ts` | Static module scan, 14 local imports, exports GET, PUT, PATCH, DELETE | entry |
| `src/app/api/v1/documents/[id]/share/route.ts` | Static module scan, 4 local imports, exports GET, POST, PATCH, DELETE | entry |
| `src/app/api/v1/documents/[id]/status/route.ts` | Static module scan, 1 local imports, exports GET | entry |
| `src/app/api/v1/documents/[id]/upload/route.ts` | Static module scan, 10 local imports, exports POST | entry |
| `src/app/api/v1/documents/[id]/vectorize/route.ts` | Static module scan, 7 local imports, exports POST | entry |
| `src/app/api/v1/documents/compare/route.ts` | Static module scan, 2 local imports, exports GET, POST | entry |
| `src/app/api/v1/documents/create/route.ts` | Static module scan, 5 local imports, exports POST, GET | entry |
| `src/app/api/v1/documents/process/route.ts` | Static module scan, 8 local imports, exports POST, GET | entry |
| `src/app/api/v1/documents/proxy/route.ts` | Static module scan, 0 local imports, exports GET | entry |
| `src/app/api/v1/documents/route.ts` | Static module scan, 4 local imports, exports GET | entry |
| `src/app/api/v1/documents/score/route.ts` | Static module scan, 8 local imports, exports POST | entry |
| `src/app/api/v1/documents/upload/route.ts` | Static module scan, 20 local imports, exports POST, GET | entry |
| `src/app/api/v1/embeddings/route.ts` | Static module scan, 2 local imports, exports POST, DELETE | entry |
| `src/app/api/v1/error.tsx` | Static module scan, 0 local imports, exports ApiError | entry |
| `src/app/api/v1/file-processing/route.ts` | Static module scan, 4 local imports, exports runtime, POST | entry |
| `src/app/api/v1/folders/[id]/route.ts` | Static module scan, 2 local imports, exports GET, PUT, DELETE | entry |
| `src/app/api/v1/folders/route.ts` | Static module scan, 3 local imports, exports GET, POST | entry |
| `src/app/api/v1/health/db/route.ts` | Static module scan, 2 local imports, exports dynamic, GET | entry |
| `src/app/api/v1/health/detailed/route.ts` | Static module scan, 2 local imports, exports dynamic, GET | entry |
| `src/app/api/v1/health/route.ts` | Static module scan, 1 local imports, exports dynamic, GET, HEAD | entry |
| `src/app/api/v1/inbox/route.ts` | Static module scan, 5 local imports, exports GET, POST | entry |
| `src/app/api/v1/matches/cached/route.ts` | Static module scan, 2 local imports, exports GET | entry |
| `src/app/api/v1/notifications/[id]/route.ts` | Static module scan, 3 local imports, exports GET, PATCH, DELETE | entry |
| `src/app/api/v1/notifications/preferences/route.ts` | Static module scan, 1 local imports, exports GET, PUT | entry |
| `src/app/api/v1/notifications/route.ts` | Static module scan, 4 local imports, exports GET, POST, PATCH | entry |
| `src/app/api/v1/notifications/stream/route.ts` | Static module scan, 2 local imports, exports HEAD, GET | entry |
| `src/app/api/v1/organizations/members/[id]/route.ts` | Static module scan, 2 local imports, exports GET, PATCH, DELETE | entry |
| `src/app/api/v1/organizations/members/route.ts` | Static module scan, 2 local imports, exports GET, POST | entry |
| `src/app/api/v1/organizations/route.ts` | Static module scan, 3 local imports, exports GET, POST, PATCH, DELETE | entry |
| `src/app/api/v1/pricing/plans/route.ts` | Static module scan, 2 local imports, exports GET, POST | entry |
| `src/app/api/v1/pricing/route.ts` | Static module scan, 5 local imports, exports GET, DELETE | entry |
| `src/app/api/v1/profile/personal/route.ts` | Static module scan, 2 local imports, exports GET, PUT | entry |
| `src/app/api/v1/profile/route.ts` | Static module scan, 6 local imports, exports GET, PATCH, DELETE | entry |
| `src/app/api/v1/profile/sam-sync/route.ts` | Static module scan, 2 local imports, exports POST, OPTIONS | entry |
| `src/app/api/v1/provider-credits/route.ts` | Static module scan, 0 local imports, exports GET | entry |
| `src/app/api/v1/records/actions/route.ts` | Static module scan, 4 local imports, exports GET, POST | entry |
| `src/app/api/v1/records/assets/[id]/route.ts` | Static module scan, 4 local imports, exports GET, PATCH, DELETE | entry |
| `src/app/api/v1/records/assets/route.ts` | Static module scan, 3 local imports, exports GET, POST | entry |
| `src/app/api/v1/records/bills/[id]/route.ts` | Static module scan, 4 local imports, exports GET, PATCH, DELETE | entry |
| `src/app/api/v1/records/bills/route.ts` | Static module scan, 3 local imports, exports GET, POST | entry |
| `src/app/api/v1/records/evidence-packs/route.ts` | Static module scan, 7 local imports, exports GET, POST | entry |
| `src/app/api/v1/records/important-dates/[id]/route.ts` | Static module scan, 4 local imports, exports GET, PATCH, DELETE | entry |
| `src/app/api/v1/records/important-dates/route.ts` | Static module scan, 3 local imports, exports GET, POST | entry |
| `src/app/api/v1/records/insights/route.ts` | Static module scan, 3 local imports, exports GET, POST | entry |
| `src/app/api/v1/records/readiness/route.ts` | Static module scan, 3 local imports, exports GET, POST | entry |
| `src/app/api/v1/records/subscriptions/[id]/route.ts` | Static module scan, 4 local imports, exports GET, PATCH, DELETE | entry |
| `src/app/api/v1/records/subscriptions/route.ts` | Static module scan, 3 local imports, exports GET, POST | entry |
| `src/app/api/v1/records/summary/route.ts` | Static module scan, 3 local imports, exports GET | entry |
| `src/app/api/v1/records/warranties/[id]/route.ts` | Static module scan, 4 local imports, exports GET, PATCH, DELETE | entry |
| `src/app/api/v1/records/warranties/route.ts` | Static module scan, 3 local imports, exports GET, POST | entry |
| `src/app/api/v1/relationships/route.ts` | Static module scan, 3 local imports, exports GET, POST | entry |
| `src/app/api/v1/reminders/[id]/complete/route.ts` | Static module scan, 2 local imports, exports POST | entry |
| `src/app/api/v1/reminders/[id]/dismiss/route.ts` | Static module scan, 2 local imports, exports POST | entry |
| `src/app/api/v1/reminders/[id]/reopen/route.ts` | Static module scan, 2 local imports, exports POST | entry |
| `src/app/api/v1/reminders/[id]/route.ts` | Static module scan, 3 local imports, exports GET, PATCH, DELETE | entry |
| `src/app/api/v1/reminders/[id]/snooze/route.ts` | Static module scan, 3 local imports, exports POST | entry |
| `src/app/api/v1/reminders/preferences/route.ts` | Static module scan, 3 local imports, exports GET, PUT | entry |
| `src/app/api/v1/reminders/process-due/route.ts` | Static module scan, 2 local imports, exports POST | entry |
| `src/app/api/v1/reminders/route.ts` | Static module scan, 3 local imports, exports GET, POST | entry |
| `src/app/api/v1/reminders/suggestions/approve/route.ts` | Static module scan, 3 local imports, exports POST | entry |
| `src/app/api/v1/reminders/suggestions/route.ts` | Static module scan, 2 local imports, exports GET | entry |
| `src/app/api/v1/sales-inquiry/route.ts` | Static module scan, 1 local imports, exports POST | entry |
| `src/app/api/v1/saved-searches/[id]/execute/route.ts` | Static module scan, 1 local imports, exports POST | entry |
| `src/app/api/v1/saved-searches/[id]/route.ts` | Static module scan, 2 local imports, exports GET, PUT, DELETE | entry |
| `src/app/api/v1/saved-searches/prefetch/route.ts` | Static module scan, 1 local imports, exports GET | entry |
| `src/app/api/v1/saved-searches/route.ts` | Static module scan, 3 local imports, exports GET, POST | entry |
| `src/app/api/v1/search/global/route.ts` | Static module scan, 3 local imports, exports GlobalSearchResultItem, GET | entry |
| `src/app/api/v1/search/similarity/route.ts` | Static module scan, 2 local imports, exports POST | entry |
| `src/app/api/v1/settings/route.ts` | Static module scan, 2 local imports, exports GET, POST, DELETE | entry |
| `src/app/api/v1/settings/test-connection/route.ts` | Static module scan, 2 local imports, exports POST | entry |
| `src/app/api/v1/shared/[token]/route.ts` | Static module scan, 4 local imports, exports POST | entry |
| `src/app/api/v1/storage/delete/route.ts` | Static module scan, 4 local imports, exports DELETE, POST | entry |
| `src/app/api/v1/storage/download/route.ts` | Static module scan, 3 local imports, exports GET | entry |
| `src/app/api/v1/storage/upload/route.ts` | Static module scan, 5 local imports, exports POST | entry |
| `src/app/api/v1/upload/route.ts` | Static module scan, 2 local imports, exports POST, OPTIONS | entry |
| `src/app/api/v1/usage/stats/route.ts` | Static module scan, 2 local imports, exports GET, POST | entry |
| `src/app/api/v1/user/init/route.ts` | Static module scan, 1 local imports, exports POST | entry |
| `src/app/api/v1/user/route.ts` | Static module scan, 7 local imports, exports GET, PATCH | entry |
| `src/app/api/v1/user/sync/route.ts` | Static module scan, 2 local imports, exports POST | entry |
| `src/app/api/v1/vectors/delete/route.ts` | Static module scan, 6 local imports, exports DELETE | entry |
| `src/app/api/v1/vectors/health/route.ts` | Static module scan, 2 local imports, exports GET, POST | entry |
| `src/app/api/v1/vectors/indexes/route.ts` | Static module scan, 2 local imports, exports GET, POST | entry |
| `src/app/api/v1/vectors/search/hybrid/route.ts` | Static module scan, 3 local imports, exports POST | entry |
| `src/app/api/v1/webhooks/clerk/route.ts` | Static module scan, 2 local imports, exports POST | entry |
| `src/app/api/v1/webhooks/stripe/route.ts` | Static module scan, 7 local imports, exports POST | entry |
| `src/app/api/webhooks/github-discord/route.ts` | Static module scan, 0 local imports, exports POST, GET | entry |
| `src/app/assistant/route.ts` | Static module scan, 0 local imports, exports GET | entry |
| `src/app/billing/page.tsx` | Static module scan, 2 local imports, exports metadata, BillingPage | entry |
| `src/app/chat/page.tsx` | Static module scan, 2 local imports, exports ChatPage | entry |
| `src/app/components-showcase/page.tsx` | Static module scan, 16 local imports, exports ComponentsShowcasePage | entry |
| `src/app/dashboard/ai-analytics/page.tsx` | Static module scan, 3 local imports, exports metadata, AIAnalyticsPage | entry |
| `src/app/dashboard/error.tsx` | Static module scan, 2 local imports, exports DashboardError | entry |
| `src/app/dashboard/page.tsx` | Static module scan, 8 local imports, exports DashboardPage | entry |
| `src/app/documents/[id]/page.tsx` | Static module scan, 5 local imports, exports dynamic, DocumentDetailsPage | entry |
| `src/app/documents/compare/page.tsx` | Static module scan, 3 local imports, exports metadata, ComparePage | entry |
| `src/app/documents/folder/[folderId]/page.tsx` | Static module scan, 2 local imports, exports FolderPage | entry |
| `src/app/documents/inbox/page.tsx` | Static module scan, 2 local imports, exports InboxPage | entry |
| `src/app/documents/page.tsx` | Static module scan, 2 local imports, exports dynamic, metadata, Documents | entry |
| `src/app/error.tsx` | Static module scan, 2 local imports, exports Error | entry |
| `src/app/globals.css` | Text indexed, 338 lines | reachable |
| `src/app/layout.tsx` | Static module scan, 6 local imports, exports metadata, RootLayout | entry |
| `src/app/logs/logs-page-client.tsx` | Static module scan, 9 local imports, exports LogsPageClient | reachable |
| `src/app/logs/page.tsx` | Static module scan, 2 local imports, exports metadata, LogsPage | entry |
| `src/app/not-found.tsx` | Static module scan, 2 local imports, exports NotFound | entry |
| `src/app/onboarding/page.tsx` | Static module scan, 2 local imports, exports OnboardingPage | entry |
| `src/app/overview/route.ts` | Static module scan, 0 local imports, exports GET | entry |
| `src/app/page.tsx` | Static module scan, 1 local imports, exports revalidate, metadata, HomePage | entry |
| `src/app/profile/page.tsx` | Static module scan, 12 local imports, exports ProfilePage | entry |
| `src/app/records/actions/page.tsx` | Static module scan, 2 local imports, exports metadata, ActionsPage | entry |
| `src/app/records/connections/page.tsx` | Static module scan, 3 local imports, exports RecordConnectionsPage | entry |
| `src/app/records/evidence-packs/page.tsx` | Static module scan, 3 local imports, exports metadata, EvidencePacksPage | entry |
| `src/app/records/insights/page.tsx` | Static module scan, 2 local imports, exports metadata, InsightsPage | entry |
| `src/app/records/page.tsx` | Static module scan, 2 local imports, exports RecordsPage | entry |
| `src/app/records/readiness/page.tsx` | Static module scan, 3 local imports, exports metadata, ReadinessPage | entry |
| `src/app/reminders/page.tsx` | Static module scan, 4 local imports, exports RemindersPage | entry |
| `src/app/settings/page.tsx` | Static module scan, 6 local imports, exports SettingsPage | entry |
| `src/app/shared/[token]/page.tsx` | Static module scan, 0 local imports, exports SharedDocument | entry |
| `src/app/sign-in/[[...sign-in]]/page.tsx` | Static module scan, 1 local imports, exports metadata, Page | entry |
| `src/app/sign-up/[[...sign-up]]/page.tsx` | Static module scan, 1 local imports, exports metadata, Page | entry |
| `src/app/subscriptions/page.tsx` | Static module scan, 7 local imports, exports SubscriptionsPage | entry |
| `src/app/unauthorized/page.tsx` | Static module scan, 0 local imports, exports UnauthorizedPage | entry |
| `src/audit-log.ts` | Static module scan, 0 local imports, exports BaseAuditLog, AuditLogWithUser, ProfileAuditData, ProfileAuditLog, BillingAuditData | unresolved |
| `src/chat.ts` | Static module scan, 0 local imports, exports ChatState, DocumentChatScope, Citation, ChatMessage, SearchResult | unresolved |
| `src/competencies.ts` | Static module scan, 0 local imports, exports CompetencyKeyword, Competency, ServiceCategory, CompetenciesData, CompetencyLevel | unresolved |
| `src/components/DataSourceSelector.tsx` | Static module scan, 7 local imports, exports DataSourceLabelWithInfo, DataSourceSelector | unresolved |
| `src/components/SavedSearchDropdown.tsx` | Static module scan, 7 local imports, exports SavedSearch, SavedSearchDropdown | unresolved |
| `src/components/SavedSearchModal.tsx` | Static module scan, 12 local imports, exports SavedSearchModal | unresolved |
| `src/components/ServiceCompetencySelector.tsx` | Static module scan, 8 local imports | unresolved |
| `src/components/account/account-deletion-status.tsx` | Static module scan, 5 local imports, exports AccountDeletionStatus | reachable |
| `src/components/account/delete-account-dialog.tsx` | Static module scan, 9 local imports, exports DeleteAccountDialog | reachable |
| `src/components/ai/ab-test-dashboard.tsx` | Static module scan, 6 local imports, exports ABTestDashboard | unresolved |
| `src/components/ai/admin/routing-config-admin.tsx` | Static module scan, 11 local imports, exports RoutingConfigAdmin | unresolved |
| `src/components/ai/ai-settings-panel.tsx` | Static module scan, 10 local imports, exports AISettingsPanel | unresolved |
| `src/components/ai/clean-ai-chat.tsx` | Static module scan, 21 local imports, exports Citation, CleanAIChat | unresolved |
| `src/components/ai/feature-flag-manager.tsx` | Static module scan, 10 local imports, exports FeatureFlagManager | unresolved |
| `src/components/ai/hybrid-analytics-dashboard.tsx` | Static module scan, 15 local imports, exports HybridAnalyticsDashboard | reachable |
| `src/components/ai/intelligent-routing-dashboard.tsx` | Static module scan, 10 local imports, exports IntelligentRoutingDashboard | unresolved |
| `src/components/ai/model-selection-modal.tsx` | Static module scan, 7 local imports, exports ModelSelectionModal | unresolved |
| `src/components/ai/prompt-library-demo-simple.tsx` | Static module scan, 8 local imports, exports PromptLibraryDemoSimple | unresolved |
| `src/components/ai/prompt-library-demo.tsx` | Static module scan, 7 local imports, exports PromptLibraryDemo | unresolved |
| `src/components/assistant/lifekeeper-assistant.tsx` | Static module scan, 2 local imports, exports LifekeeperAssistant | reachable |
| `src/components/audit-logs-dashboard.tsx` | Static module scan, 9 local imports, exports AuditLogsDashboard | unresolved |
| `src/components/billing/billing-dashboard.tsx` | Static module scan, 17 local imports, exports BillingDashboard | reachable |
| `src/components/billing/billing-history.tsx` | Static module scan, 6 local imports, exports BillingHistory | reachable |
| `src/components/billing/billing-status-debug.tsx` | Static module scan, 3 local imports, exports BillingStatusDebug | reachable |
| `src/components/billing/index.ts` | Static module scan, 6 local imports | reachable |
| `src/components/billing/plan-selection-cards.tsx` | Static module scan, 7 local imports, exports PlanSelectionCards | reachable |
| `src/components/billing/trial-countdown.tsx` | Static module scan, 1 local imports, exports TrialCountdown, TrialCountdownText | reachable |
| `src/components/billing/usage-chart.tsx` | Static module scan, 2 local imports, exports UsageChart | reachable |
| `src/components/blocks/editor-00/editor.tsx` | Static module scan, 4 local imports, exports Editor | unresolved |
| `src/components/blocks/editor-00/nodes.ts` | Static module scan, 0 local imports, exports nodes | unresolved |
| `src/components/blocks/editor-00/plugins.tsx` | Static module scan, 1 local imports, exports Plugins | unresolved |
| `src/components/blocks/editor-x/editor.tsx` | Static module scan, 6 local imports, exports Editor | unresolved |
| `src/components/blocks/editor-x/nodes.ts` | Static module scan, 18 local imports, exports nodes | unresolved |
| `src/components/blocks/editor-x/plugins.tsx` | Static module scan, 101 local imports, exports Plugins | unresolved |
| `src/components/charts/trading-chart.tsx` | Static module scan, 4 local imports, exports TradingChart | unresolved |
| `src/components/chat/citations-panel.tsx` | Static module scan, 3 local imports, exports CitationsPanel | unresolved |
| `src/components/chat/citations.tsx` | Static module scan, 3 local imports, exports Citations | unresolved |
| `src/components/chat/document-chat-toggle.tsx` | Static module scan, 2 local imports, exports DocumentChatToggle | unresolved |
| `src/components/chat/document-scope-selector.tsx` | Static module scan, 7 local imports, exports DocumentChatScope, DocumentScopeSelector | unresolved |
| `src/components/chat/enhanced-message-renderer.test.tsx` | Static module scan, 1 local imports | unresolved |
| `src/components/chat/enhanced-message-renderer.tsx` | Static module scan, 7 local imports, exports EnhancedMessageRenderer | unresolved |
| `src/components/chat/file-metadata-editor.tsx` | Static module scan, 10 local imports, exports FileMetadataEditor | unresolved |
| `src/components/chat/file-preview.tsx` | Static module scan, 4 local imports, exports FilePreview | unresolved |
| `src/components/chat/floating-chat.tsx` | Static module scan, 7 local imports, exports FloatingChat | unresolved |
| `src/components/chat/message-actions.tsx` | Static module scan, 2 local imports, exports MessageActions | unresolved |
| `src/components/chat/react-markdown-renderer.tsx` | Static module scan, 1 local imports, exports ReactMarkdownRenderer | unresolved |
| `src/components/chat/universal-message-renderer.tsx` | Static module scan, 3 local imports, exports UniversalMessageRenderer | unresolved |
| `src/components/competency/CompetencyCombobox.tsx` | Static module scan, 10 local imports | unresolved |
| `src/components/contact-sales-modal.tsx` | Static module scan, 6 local imports, exports ContactSalesModal | unresolved |
| `src/components/contact/contact-sales-modal.tsx` | Static module scan, 6 local imports, exports ContactSalesModal | reachable |
| `src/components/cost-analytics-dashboard.tsx` | Static module scan, 5 local imports, exports CostAnalyticsDashboard | unresolved |
| `src/components/dashboard/ai-insights.tsx` | Static module scan, 6 local imports, exports InsightItem, AiInsightsProps, AiInsights | reachable |
| `src/components/dashboard/dashboard-stats.tsx` | Static module scan, 1 local imports, exports OverviewStatsData, DashboardStats | reachable |
| `src/components/dashboard/dashboard-welcome.tsx` | Static module scan, 1 local imports, exports DashboardWelcome | reachable |
| `src/components/dashboard/quick-upload-dialog.tsx` | Static module scan, 4 local imports, exports QuickUploadDialogProps, QuickUploadDialog | reachable |
| `src/components/dashboard/recent-documents.tsx` | Static module scan, 7 local imports, exports RecentDocumentItem, RecentDocumentsProps, RecentDocuments | reachable |
| `src/components/dashboard/upcoming-activity.tsx` | Static module scan, 6 local imports, exports UpcomingActivityItem, UpcomingActivityProps, UpcomingActivity | reachable |
| `src/components/dashboard/user-activity.tsx` | Static module scan, 4 local imports, exports UserActivity | unresolved |
| `src/components/data-initializer.tsx` | Static module scan, 4 local imports, exports DataInitializer | unresolved |
| `src/components/design-system/archive-preview.tsx` | Static module scan, 4 local imports, exports ArchivePreview | reachable |
| `src/components/design-system/archive.module.css` | Text indexed, 247 lines | reachable |
| `src/components/design-system/record-status.tsx` | Static module scan, 1 local imports, exports RecordStatusValue, RecordStatus | reachable |
| `src/components/documents/breadcrumb-navigation.tsx` | Static module scan, 1 local imports, exports BreadcrumbNavigation | unresolved |
| `src/components/documents/canvas-preview-with-fetch.tsx` | Static module scan, 2 local imports, exports CanvasPreviewWithFetch | unresolved |
| `src/components/documents/create-document-modal.tsx` | Static module scan, 12 local imports, exports CreateDocumentModal | unresolved |
| `src/components/documents/delete-confirmation-modal.tsx` | Static module scan, 6 local imports, exports DeleteConfirmationModal | unresolved |
| `src/components/documents/document-card.tsx` | Static module scan, 7 local imports, exports DocumentCard | unresolved |
| `src/components/documents/document-chat-interface.tsx` | Static module scan, 7 local imports, exports DocumentChatInterface, ChatToggleButton | unresolved |
| `src/components/documents/document-comparison.tsx` | Static module scan, 5 local imports, exports DocumentComparison | reachable |
| `src/components/documents/document-details-view.tsx` | Static module scan, 30 local imports, exports DocumentDetailsView | unresolved |
| `src/components/documents/document-details.tsx` | Static module scan, 2 local imports, exports DocumentDetails | unresolved |
| `src/components/documents/document-modal.tsx` | Static module scan, 8 local imports, exports DocumentModal | unresolved |
| `src/components/documents/document-thumbnail.tsx` | Static module scan, 1 local imports, exports DocumentThumbnail | unresolved |
| `src/components/documents/documents-page.tsx` | Static module scan, 25 local imports | unresolved |
| `src/components/documents/documents-toolbar.tsx` | Static module scan, 3 local imports, exports DocumentsToolbar | unresolved |
| `src/components/documents/enhanced-document-card.tsx` | Static module scan, 6 local imports, exports EnhancedDocumentCard | unresolved |
| `src/components/documents/enhanced-documents-toolbar.tsx` | Static module scan, 3 local imports, exports EnhancedDocumentsToolbar | unresolved |
| `src/components/documents/file-preview.tsx` | Static module scan, 9 local imports, exports FilePreview | unresolved |
| `src/components/documents/file-type-utils.tsx` | Static module scan, 0 local imports, exports getFileTypeColor, getFileTypeBadgeClass, getDocumentIcon, getFileExtension, getFilenameWithoutExtension | reachable |
| `src/components/documents/file-viewer-modal.tsx` | Static module scan, 5 local imports, exports FileViewerModal | reachable |
| `src/components/documents/folder-card.tsx` | Static module scan, 3 local imports, exports FolderCard | unresolved |
| `src/components/documents/folder-delete-confirmation-modal.tsx` | Static module scan, 4 local imports, exports FolderDeleteConfirmationModal | unresolved |
| `src/components/documents/folder-delete-info-modal.tsx` | Static module scan, 3 local imports, exports FolderDeleteInfoModal | unresolved |
| `src/components/documents/index.ts` | Static module scan, 15 local imports | unresolved |
| `src/components/documents/layout/documents-breadcrumbs.tsx` | Static module scan, 1 local imports, exports DocumentsBreadcrumbs | unresolved |
| `src/components/documents/layout/documents-header.tsx` | Static module scan, 1 local imports, exports DocumentsHeader | unresolved |
| `src/components/documents/layout/documents-toolbar.tsx` | Static module scan, 5 local imports, exports DocumentsToolbar | unresolved |
| `src/components/documents/layout/index.ts` | Static module scan, 3 local imports | unresolved |
| `src/components/documents/office-canvas-preview.tsx` | Static module scan, 0 local imports, exports OfficeCanvasPreview | unresolved |
| `src/components/documents/pdf-canvas-preview.tsx` | Static module scan, 0 local imports, exports PdfCanvasPreview | unresolved |
| `src/components/documents/pdf-viewer.tsx` | Static module scan, 2 local imports, exports PDFViewer | reachable |
| `src/components/documents/responsive-canvas-preview.tsx` | Static module scan, 0 local imports, exports ResponsiveCanvasPreview | unresolved |
| `src/components/documents/text-canvas-preview.tsx` | Static module scan, 0 local imports, exports TextCanvasPreview | unresolved |
| `src/components/documents/vault-document-card.tsx` | Static module scan, 1 local imports, exports DocumentItem, VaultDocumentCard | reachable |
| `src/components/documents/vault-document-detail.tsx` | Static module scan, 10 local imports, exports VaultDocumentDetail | reachable |
| `src/components/documents/vault-document-review.tsx` | Static module scan, 9 local imports, exports VaultDocumentReview | reachable |
| `src/components/documents/vault-document-table.tsx` | Static module scan, 3 local imports, exports VaultDocumentTable | reachable |
| `src/components/documents/vault-edit-modal.tsx` | Static module scan, 4 local imports, exports VaultEditModal | reachable |
| `src/components/documents/vault-folder-dialogs.tsx` | Static module scan, 4 local imports, exports CreateFolderDialog, RenameFolderDialog, DeleteFolderDialog, MoveDocumentDialog | reachable |
| `src/components/documents/vault-library.tsx` | Static module scan, 11 local imports, exports VaultLibraryProps, VaultLibrary | reachable |
| `src/components/documents/vault-upload-dialog.tsx` | Static module scan, 4 local imports, exports FolderOption, VaultUploadDialog | reachable |
| `src/components/documents/viewers/markdown-viewer.tsx` | Static module scan, 1 local imports, exports MarkdownViewer | unresolved |
| `src/components/documents/viewers/office-viewer.tsx` | Static module scan, 1 local imports, exports OfficeViewer | unresolved |
| `src/components/documents/viewers/text-viewer.tsx` | Static module scan, 1 local imports, exports TextViewer | unresolved |
| `src/components/donation/donation-banner.tsx` | Static module scan, 4 local imports, exports DonationBanner | unresolved |
| `src/components/donation/paypal-donate-button.tsx` | Static module scan, 2 local imports, exports PayPalDonateButton, PayPalDonateForm | unresolved |
| `src/components/editor/context/floating-link-context.tsx` | Static module scan, 0 local imports, exports FloatingLinkContext, useFloatingLinkContext | unresolved |
| `src/components/editor/context/shared-autocomplete-context.tsx` | Static module scan, 0 local imports, exports SharedAutocompleteContext, useSharedAutocompleteContext | unresolved |
| `src/components/editor/context/toolbar-context.tsx` | Static module scan, 0 local imports, exports ToolbarContext, useToolbarContext | unresolved |
| `src/components/editor/editor-base-kit.tsx` | Static module scan, 21 local imports, exports BaseEditorKit | unresolved |
| `src/components/editor/editor-complete-kit.tsx` | Static module scan, 0 local imports, exports CompleteEditorKit | unresolved |
| `src/components/editor/editor-hooks/use-debounce.ts` | Static module scan, 0 local imports, exports useDebounce | unresolved |
| `src/components/editor/editor-hooks/use-modal.tsx` | Static module scan, 1 local imports, exports useEditorModal | unresolved |
| `src/components/editor/editor-hooks/use-report.ts` | Static module scan, 0 local imports, exports useReport | unresolved |
| `src/components/editor/editor-hooks/use-update-toolbar.ts` | Static module scan, 1 local imports, exports useUpdateToolbarHandler | unresolved |
| `src/components/editor/editor-kit.tsx` | Static module scan, 34 local imports, exports EditorKit, MyEditor, useEditor | unresolved |
| `src/components/editor/editor-ui/code-button.tsx` | Static module scan, 1 local imports, exports CopyButton | unresolved |
| `src/components/editor/editor-ui/colorpicker.tsx` | Static module scan, 3 local imports, exports ColorPicker | unresolved |
| `src/components/editor/editor-ui/content-editable.tsx` | Static module scan, 0 local imports, exports ContentEditable | unresolved |
| `src/components/editor/editor-ui/equation-component.tsx` | Static module scan, 3 local imports, exports EquationComponent | unresolved |
| `src/components/editor/editor-ui/equation-editor.tsx` | Static module scan, 0 local imports | unresolved |
| `src/components/editor/editor-ui/excalidraw-component.tsx` | Static module scan, 5 local imports, exports ExcalidrawComponent | unresolved |
| `src/components/editor/editor-ui/excalidraw-image.tsx` | Static module scan, 0 local imports, exports ExcalidrawImage | unresolved |
| `src/components/editor/editor-ui/excalidraw-modal.tsx` | Static module scan, 3 local imports, exports ExcalidrawInitialElements, useCallbackRefState, ExcalidrawModal | unresolved |
| `src/components/editor/editor-ui/excalidraw.tsx` | Static module scan, 0 local imports | unresolved |
| `src/components/editor/editor-ui/image-component.tsx` | Static module scan, 3 local imports, exports RIGHT_CLICK_IMAGE_COMMAND, ImageComponent | unresolved |
| `src/components/editor/editor-ui/image-resizer.tsx` | Static module scan, 1 local imports, exports ImageResizer | unresolved |
| `src/components/editor/editor-ui/inline-image-component.tsx` | Static module scan, 11 local imports, exports UpdateInlineImageDialog, InlineImageComponent | unresolved |
| `src/components/editor/editor-ui/katex-equation-alterer.tsx` | Static module scan, 6 local imports, exports KatexEquationAlterer | unresolved |
| `src/components/editor/editor-ui/katex-renderer.tsx` | Static module scan, 0 local imports, exports KatexRenderer | unresolved |
| `src/components/editor/editor-ui/poll-component.tsx` | Static module scan, 4 local imports, exports PollComponent | unresolved |
| `src/components/editor/editor-ui/poll.css` | Text indexed, 157 lines | — |
| `src/components/editor/nodes/autocomplete-node.tsx` | Static module scan, 2 local imports, exports SerializedAutocompleteNode, AutocompleteNode, $createAutocompleteNode | unresolved |
| `src/components/editor/nodes/collapsible-container-node.ts` | Static module scan, 3 local imports, exports $convertDetailsElement, CollapsibleContainerNode, $createCollapsibleContainerNode, $isCollapsibleContainerNode | unresolved |
| `src/components/editor/nodes/collapsible-content-node.ts` | Static module scan, 4 local imports, exports $convertCollapsibleContentElement, CollapsibleContentNode, $createCollapsibleContentNode, $isCollapsibleContentNode | unresolved |
| `src/components/editor/nodes/collapsible-title-node.ts` | Static module scan, 4 local imports, exports $convertSummaryElement, CollapsibleTitleNode, $createCollapsibleTitleNode, $isCollapsibleTitleNode | unresolved |
| `src/components/editor/nodes/embeds/figma-node.tsx` | Static module scan, 0 local imports, exports SerializedFigmaNode, FigmaNode, $createFigmaNode, $isFigmaNode | unresolved |
| `src/components/editor/nodes/embeds/tweet-node.tsx` | Static module scan, 0 local imports, exports SerializedTweetNode, TweetNode, $createTweetNode, $isTweetNode | unresolved |
| `src/components/editor/nodes/embeds/youtube-node.tsx` | Static module scan, 0 local imports, exports SerializedYouTubeNode, YouTubeNode, $createYouTubeNode, $isYouTubeNode | unresolved |
| `src/components/editor/nodes/emoji-node.tsx` | Static module scan, 0 local imports, exports SerializedEmojiNode, EmojiNode, $isEmojiNode, $createEmojiNode | unresolved |
| `src/components/editor/nodes/equation-node.tsx` | Static module scan, 1 local imports, exports SerializedEquationNode, EquationNode, $createEquationNode, $isEquationNode | unresolved |
| `src/components/editor/nodes/excalidraw-node.tsx` | Static module scan, 1 local imports, exports SerializedExcalidrawNode, ExcalidrawNode, $createExcalidrawNode, $isExcalidrawNode | unresolved |
| `src/components/editor/nodes/image-node.tsx` | Static module scan, 1 local imports, exports ImagePayload, SerializedImageNode, ImageNode, $createImageNode, $isImageNode | unresolved |
| `src/components/editor/nodes/inline-image-node.tsx` | Static module scan, 1 local imports, exports Position, InlineImagePayload, UpdateInlineImagePayload, SerializedInlineImageNode, InlineImageNode | unresolved |
| `src/components/editor/nodes/keyword-node.tsx` | Static module scan, 0 local imports, exports SerializedKeywordNode, KeywordNode, $createKeywordNode, $isKeywordNode | unresolved |
| `src/components/editor/nodes/layout-container-node.tsx` | Static module scan, 0 local imports, exports SerializedLayoutContainerNode, LayoutContainerNode, $createLayoutContainerNode, $isLayoutContainerNode | unresolved |
| `src/components/editor/nodes/layout-item-node.tsx` | Static module scan, 0 local imports, exports SerializedLayoutItemNode, LayoutItemNode, $createLayoutItemNode, $isLayoutItemNode | unresolved |
| `src/components/editor/nodes/mention-node.ts` | Static module scan, 0 local imports, exports SerializedMentionNode, MentionNode, $createMentionNode, $isMentionNode | unresolved |
| `src/components/editor/nodes/page-break-node.css` | Text indexed, 55 lines | — |
| `src/components/editor/nodes/page-break-node.tsx` | Static module scan, 0 local imports, exports SerializedPageBreakNode, PageBreakNode, $createPageBreakNode, $isPageBreakNode | unresolved |
| `src/components/editor/nodes/poll-node.tsx` | Static module scan, 1 local imports, exports Options, Option, createPollOption, SerializedPollNode, PollNode | unresolved |
| `src/components/editor/plate-editor.tsx` | Static module scan, 3 local imports, exports PlateEditor | unresolved |
| `src/components/editor/plate-types.ts` | Static module scan, 0 local imports, exports MyBlockElement, MyTextBlockElement, MyBlockquoteElement, MyCodeBlockElement, MyCodeLineElement | unresolved |
| `src/components/editor/plugins/actions/actions-plugin.tsx` | Static module scan, 0 local imports, exports ActionsPlugin | unresolved |
| `src/components/editor/plugins/actions/character-limit-plugin.tsx` | Static module scan, 0 local imports, exports CharacterLimitPlugin | unresolved |
| `src/components/editor/plugins/actions/clear-editor-plugin.tsx` | Static module scan, 3 local imports, exports ClearEditorActionPlugin | unresolved |
| `src/components/editor/plugins/actions/counter-character-plugin.tsx` | Static module scan, 0 local imports, exports CounterCharacterPlugin | unresolved |
| `src/components/editor/plugins/actions/edit-mode-toggle-plugin.tsx` | Static module scan, 2 local imports, exports EditModeTogglePlugin | unresolved |
| `src/components/editor/plugins/actions/import-export-plugin.tsx` | Static module scan, 2 local imports, exports ImportExportPlugin | unresolved |
| `src/components/editor/plugins/actions/markdown-toggle-plugin.tsx` | Static module scan, 1 local imports, exports MarkdownTogglePlugin | unresolved |
| `src/components/editor/plugins/actions/max-length-plugin.tsx` | Static module scan, 0 local imports, exports MaxLengthPlugin | unresolved |
| `src/components/editor/plugins/actions/share-content-plugin.tsx` | Static module scan, 3 local imports, exports ShareContentPlugin | unresolved |
| `src/components/editor/plugins/actions/speech-to-text-plugin.tsx` | Static module scan, 4 local imports, exports SPEECH_TO_TEXT_COMMAND, SUPPORT_SPEECH_RECOGNITION, SpeechToTextPlugin | unresolved |
| `src/components/editor/plugins/actions/tree-view-plugin.tsx` | Static module scan, 3 local imports, exports TreeViewPlugin | unresolved |
| `src/components/editor/plugins/ai-kit.tsx` | Static module scan, 4 local imports, exports aiChatPlugin, AIKit, PROMPT_TEMPLATES | unresolved |
| `src/components/editor/plugins/align-base-kit.tsx` | Static module scan, 0 local imports, exports BaseAlignKit | unresolved |
| `src/components/editor/plugins/align-kit.tsx` | Static module scan, 0 local imports, exports AlignKit | unresolved |
| `src/components/editor/plugins/auto-link-plugin.tsx` | Static module scan, 0 local imports, exports AutoLinkPlugin | unresolved |
| `src/components/editor/plugins/autocomplete-plugin.tsx` | Static module scan, 3 local imports, exports uuid, AutocompletePlugin | unresolved |
| `src/components/editor/plugins/autoformat-kit.tsx` | Static module scan, 0 local imports, exports AutoformatKit | unresolved |
| `src/components/editor/plugins/basic-blocks-base-kit.tsx` | Static module scan, 4 local imports, exports BaseBasicBlocksKit | unresolved |
| `src/components/editor/plugins/basic-blocks-kit.tsx` | Static module scan, 4 local imports, exports BasicBlocksKit | unresolved |
| `src/components/editor/plugins/basic-marks-base-kit.tsx` | Static module scan, 3 local imports, exports BaseBasicMarksKit | unresolved |
| `src/components/editor/plugins/basic-marks-kit.tsx` | Static module scan, 3 local imports, exports BasicMarksKit | unresolved |
| `src/components/editor/plugins/basic-nodes-kit.tsx` | Static module scan, 2 local imports, exports BasicNodesKit | unresolved |
| `src/components/editor/plugins/block-menu-kit.tsx` | Static module scan, 2 local imports, exports BlockMenuKit | unresolved |
| `src/components/editor/plugins/block-placeholder-kit.tsx` | Static module scan, 0 local imports, exports BlockPlaceholderKit | unresolved |
| `src/components/editor/plugins/block-selection-kit.tsx` | Static module scan, 1 local imports, exports BlockSelectionKit | unresolved |
| `src/components/editor/plugins/callout-base-kit.tsx` | Static module scan, 1 local imports, exports BaseCalloutKit | unresolved |
| `src/components/editor/plugins/callout-kit.tsx` | Static module scan, 1 local imports, exports CalloutKit | unresolved |
| `src/components/editor/plugins/code-action-menu-plugin.tsx` | Static module scan, 2 local imports, exports CodeActionMenuPlugin | unresolved |
| `src/components/editor/plugins/code-block-base-kit.tsx` | Static module scan, 1 local imports, exports BaseCodeBlockKit | unresolved |
| `src/components/editor/plugins/code-block-kit.tsx` | Static module scan, 1 local imports, exports CodeBlockKit | unresolved |
| `src/components/editor/plugins/code-highlight-plugin.tsx` | Static module scan, 0 local imports, exports CodeHighlightPlugin | unresolved |
| `src/components/editor/plugins/collapsible-plugin.tsx` | Static module scan, 3 local imports, exports INSERT_COLLAPSIBLE_COMMAND, CollapsiblePlugin | unresolved |
| `src/components/editor/plugins/column-base-kit.tsx` | Static module scan, 1 local imports, exports BaseColumnKit | unresolved |
| `src/components/editor/plugins/column-kit.tsx` | Static module scan, 1 local imports, exports ColumnKit | unresolved |
| `src/components/editor/plugins/comment-base-kit.tsx` | Static module scan, 1 local imports, exports BaseCommentKit | unresolved |
| `src/components/editor/plugins/comment-kit.tsx` | Static module scan, 1 local imports, exports commentPlugin, CommentKit | unresolved |
| `src/components/editor/plugins/component-picker-menu-plugin.tsx` | Static module scan, 4 local imports, exports ComponentPickerMenuPlugin | unresolved |
| `src/components/editor/plugins/context-menu-plugin.tsx` | Static module scan, 3 local imports, exports ContextMenuOption, ContextMenuPlugin | unresolved |
| `src/components/editor/plugins/copilot-kit.tsx` | Static module scan, 2 local imports, exports CopilotKit | unresolved |
| `src/components/editor/plugins/cursor-overlay-kit.tsx` | Static module scan, 1 local imports, exports CursorOverlayKit | unresolved |
| `src/components/editor/plugins/date-base-kit.tsx` | Static module scan, 1 local imports, exports BaseDateKit | unresolved |
| `src/components/editor/plugins/date-kit.tsx` | Static module scan, 1 local imports, exports DateKit | unresolved |
| `src/components/editor/plugins/default/lexical-context-menu-plugin.tsx` | Static module scan, 0 local imports | unresolved |
| `src/components/editor/plugins/default/lexical-typeahead-menu-plugin.ts` | Static module scan, 0 local imports | unresolved |
| `src/components/editor/plugins/discussion-kit.tsx` | Static module scan, 2 local imports, exports TDiscussion, discussionPlugin, DiscussionKit | unresolved |
| `src/components/editor/plugins/dnd-kit.tsx` | Static module scan, 1 local imports, exports DndKit | unresolved |
| `src/components/editor/plugins/docx-kit.tsx` | Static module scan, 0 local imports, exports DocxKit | unresolved |
| `src/components/editor/plugins/drag-drop-paste-plugin.tsx` | Static module scan, 1 local imports, exports DragDropPastePlugin | unresolved |
| `src/components/editor/plugins/draggable-block-plugin.tsx` | Static module scan, 0 local imports, exports DraggableBlockPlugin | unresolved |
| `src/components/editor/plugins/embeds/auto-embed-plugin.tsx` | Static module scan, 9 local imports, exports CustomEmbedConfig, YoutubeEmbedConfig, TwitterEmbedConfig, FigmaEmbedConfig, EmbedConfigs | unresolved |
| `src/components/editor/plugins/embeds/figma-plugin.tsx` | Static module scan, 1 local imports, exports INSERT_FIGMA_COMMAND, FigmaPlugin | unresolved |
| `src/components/editor/plugins/embeds/twitter-plugin.tsx` | Static module scan, 1 local imports, exports INSERT_TWEET_COMMAND, TwitterPlugin | unresolved |
| `src/components/editor/plugins/embeds/youtube-plugin.tsx` | Static module scan, 1 local imports, exports INSERT_YOUTUBE_COMMAND, YouTubePlugin | unresolved |
| `src/components/editor/plugins/emoji-kit.tsx` | Static module scan, 1 local imports, exports EmojiKit | unresolved |
| `src/components/editor/plugins/emoji-picker-plugin.tsx` | Static module scan, 3 local imports, exports EmojiPickerPlugin | unresolved |
| `src/components/editor/plugins/emojis-plugin.tsx` | Static module scan, 1 local imports, exports EmojisPlugin | unresolved |
| `src/components/editor/plugins/equations-plugin.tsx` | Static module scan, 2 local imports, exports INSERT_EQUATION_COMMAND, InsertEquationDialog, EquationsPlugin | unresolved |
| `src/components/editor/plugins/excalidraw-plugin.tsx` | Static module scan, 3 local imports, exports INSERT_EXCALIDRAW_COMMAND, ExcalidrawPlugin | unresolved |
| `src/components/editor/plugins/exit-break-kit.tsx` | Static module scan, 0 local imports, exports ExitBreakKit | unresolved |
| `src/components/editor/plugins/fixed-toolbar-kit.tsx` | Static module scan, 2 local imports, exports FixedToolbarKit | unresolved |
| `src/components/editor/plugins/floating-link-editor-plugin.tsx` | Static module scan, 6 local imports, exports FloatingLinkEditorPlugin | unresolved |
| `src/components/editor/plugins/floating-text-format-plugin.tsx` | Static module scan, 6 local imports, exports FloatingTextFormatToolbarPlugin | unresolved |
| `src/components/editor/plugins/floating-toolbar-kit.tsx` | Static module scan, 2 local imports, exports FloatingToolbarKit | unresolved |
| `src/components/editor/plugins/font-base-kit.tsx` | Static module scan, 0 local imports, exports BaseFontKit | unresolved |
| `src/components/editor/plugins/font-kit.tsx` | Static module scan, 0 local imports, exports FontKit | unresolved |
| `src/components/editor/plugins/images-plugin.tsx` | Static module scan, 7 local imports, exports InsertImagePayload, INSERT_IMAGE_COMMAND, InsertImageUriDialogBody, InsertImageUploadedDialogBody, InsertImageDialog | unresolved |
| `src/components/editor/plugins/indent-base-kit.tsx` | Static module scan, 0 local imports, exports BaseIndentKit | unresolved |
| `src/components/editor/plugins/indent-kit.tsx` | Static module scan, 0 local imports, exports IndentKit | unresolved |
| `src/components/editor/plugins/inline-image-plugin.tsx` | Static module scan, 8 local imports, exports InsertInlineImagePayload, INSERT_INLINE_IMAGE_COMMAND, InsertInlineImageDialog, InlineImagePlugin | unresolved |
| `src/components/editor/plugins/keywords-plugin.tsx` | Static module scan, 1 local imports, exports KeywordsPlugin | unresolved |
| `src/components/editor/plugins/layout-plugin.tsx` | Static module scan, 4 local imports, exports InsertLayoutDialog, INSERT_LAYOUT_COMMAND, UPDATE_LAYOUT_COMMAND, LayoutPlugin | unresolved |
| `src/components/editor/plugins/line-height-base-kit.tsx` | Static module scan, 0 local imports, exports BaseLineHeightKit | unresolved |
| `src/components/editor/plugins/line-height-kit.tsx` | Static module scan, 0 local imports, exports LineHeightKit | unresolved |
| `src/components/editor/plugins/link-base-kit.tsx` | Static module scan, 1 local imports, exports BaseLinkKit | unresolved |
| `src/components/editor/plugins/link-kit.tsx` | Static module scan, 2 local imports, exports LinkKit | unresolved |
| `src/components/editor/plugins/link-plugin.tsx` | Static module scan, 1 local imports, exports LinkPlugin | unresolved |
| `src/components/editor/plugins/list-base-kit.tsx` | Static module scan, 2 local imports, exports BaseListKit | unresolved |
| `src/components/editor/plugins/list-kit.tsx` | Static module scan, 2 local imports, exports ListKit | unresolved |
| `src/components/editor/plugins/list-max-indent-level-plugin.tsx` | Static module scan, 0 local imports, exports ListMaxIndentLevelPlugin | unresolved |
| `src/components/editor/plugins/markdown-kit.tsx` | Static module scan, 0 local imports, exports MarkdownKit | unresolved |
| `src/components/editor/plugins/math-base-kit.tsx` | Static module scan, 1 local imports, exports BaseMathKit | unresolved |
| `src/components/editor/plugins/math-kit.tsx` | Static module scan, 1 local imports, exports MathKit | unresolved |
| `src/components/editor/plugins/media-base-kit.tsx` | Static module scan, 4 local imports, exports BaseMediaKit | unresolved |
| `src/components/editor/plugins/media-kit.tsx` | Static module scan, 8 local imports, exports MediaKit | unresolved |
| `src/components/editor/plugins/mention-base-kit.tsx` | Static module scan, 1 local imports, exports BaseMentionKit | unresolved |
| `src/components/editor/plugins/mention-kit.tsx` | Static module scan, 1 local imports, exports MentionKit | unresolved |
| `src/components/editor/plugins/mentions-plugin.tsx` | Static module scan, 3 local imports, exports MentionsPlugin | unresolved |
| `src/components/editor/plugins/page-break-plugin.tsx` | Static module scan, 1 local imports, exports INSERT_PAGE_BREAK, PageBreakPlugin | unresolved |
| `src/components/editor/plugins/picker/alignment-picker-plugin.tsx` | Static module scan, 1 local imports, exports AlignmentPickerPlugin | unresolved |
| `src/components/editor/plugins/picker/bulleted-list-picker-plugin.tsx` | Static module scan, 1 local imports, exports BulletedListPickerPlugin | unresolved |
| `src/components/editor/plugins/picker/check-list-picker-plugin.tsx` | Static module scan, 1 local imports, exports CheckListPickerPlugin | unresolved |
| `src/components/editor/plugins/picker/code-picker-plugin.tsx` | Static module scan, 1 local imports, exports CodePickerPlugin | unresolved |
| `src/components/editor/plugins/picker/collapsible-picker-plugin.tsx` | Static module scan, 3 local imports, exports CollapsiblePickerPlugin | unresolved |
| `src/components/editor/plugins/picker/columns-layout-picker-plugin.tsx` | Static module scan, 2 local imports, exports ColumnsLayoutPickerPlugin | unresolved |
| `src/components/editor/plugins/picker/component-picker-option.tsx` | Static module scan, 0 local imports, exports ComponentPickerOption | unresolved |
| `src/components/editor/plugins/picker/divider-picker-plugin.tsx` | Static module scan, 1 local imports, exports DividerPickerPlugin | unresolved |
| `src/components/editor/plugins/picker/embeds-picker-plugin.tsx` | Static module scan, 2 local imports, exports EmbedsPickerPlugin | unresolved |
| `src/components/editor/plugins/picker/equation-picker-plugin.tsx` | Static module scan, 2 local imports, exports EquationPickerPlugin | unresolved |
| `src/components/editor/plugins/picker/excalidraw-picker-plugin.tsx` | Static module scan, 2 local imports, exports ExcalidrawPickerPlugin | unresolved |
| `src/components/editor/plugins/picker/heading-picker-plugin.tsx` | Static module scan, 1 local imports, exports HeadingPickerPlugin | unresolved |
| `src/components/editor/plugins/picker/image-picker-plugin.tsx` | Static module scan, 2 local imports, exports ImagePickerPlugin | unresolved |
| `src/components/editor/plugins/picker/numbered-list-picker-plugin.tsx` | Static module scan, 1 local imports, exports NumberedListPickerPlugin | unresolved |
| `src/components/editor/plugins/picker/page-break-picker-plugin.tsx` | Static module scan, 2 local imports, exports PageBreakPickerPlugin | unresolved |
| `src/components/editor/plugins/picker/paragraph-picker-plugin.tsx` | Static module scan, 1 local imports, exports ParagraphPickerPlugin | unresolved |
| `src/components/editor/plugins/picker/poll-picker-plugin.tsx` | Static module scan, 2 local imports, exports PollPickerPlugin | unresolved |
| `src/components/editor/plugins/picker/quote-picker-plugin.tsx` | Static module scan, 1 local imports, exports QuotePickerPlugin | unresolved |
| `src/components/editor/plugins/picker/table-picker-plugin.tsx` | Static module scan, 2 local imports, exports TablePickerPlugin, DynamicTablePickerPlugin | unresolved |
| `src/components/editor/plugins/poll-plugin.tsx` | Static module scan, 5 local imports, exports INSERT_POLL_COMMAND, InsertPollDialog, PollPlugin | unresolved |
| `src/components/editor/plugins/slash-kit.tsx` | Static module scan, 1 local imports, exports SlashKit | unresolved |
| `src/components/editor/plugins/suggestion-base-kit.tsx` | Static module scan, 1 local imports, exports BaseSuggestionKit | unresolved |
| `src/components/editor/plugins/suggestion-kit.tsx` | Static module scan, 3 local imports, exports SuggestionConfig, suggestionPlugin, SuggestionKit | unresolved |
| `src/components/editor/plugins/tab-focus-plugin.tsx` | Static module scan, 0 local imports, exports TabFocusPlugin | unresolved |
| `src/components/editor/plugins/table-action-menu-plugin.tsx` | Static module scan, 4 local imports, exports TableActionMenuPlugin | unresolved |
| `src/components/editor/plugins/table-base-kit.tsx` | Static module scan, 1 local imports, exports BaseTableKit | unresolved |
| `src/components/editor/plugins/table-cell-resizer-plugin.tsx` | Static module scan, 1 local imports, exports TableCellResizerPlugin | unresolved |
| `src/components/editor/plugins/table-hover-actions-plugin.tsx` | Static module scan, 1 local imports, exports TableHoverActionsPlugin | unresolved |
| `src/components/editor/plugins/table-kit.tsx` | Static module scan, 1 local imports, exports TableKit | unresolved |
| `src/components/editor/plugins/table-plugin.tsx` | Static module scan, 5 local imports, exports InsertTableCommandPayload, CellContextShape, CellEditorConfig, INSERT_NEW_TABLE_COMMAND, CellContext | unresolved |
| `src/components/editor/plugins/toc-base-kit.tsx` | Static module scan, 1 local imports, exports BaseTocKit | unresolved |
| `src/components/editor/plugins/toc-kit.tsx` | Static module scan, 1 local imports, exports TocKit | unresolved |
| `src/components/editor/plugins/toggle-base-kit.tsx` | Static module scan, 1 local imports, exports BaseToggleKit | unresolved |
| `src/components/editor/plugins/toggle-kit.tsx` | Static module scan, 2 local imports, exports ToggleKit | unresolved |
| `src/components/editor/plugins/toolbar/block-format-toolbar-plugin.tsx` | Static module scan, 4 local imports, exports BlockFormatDropDown | unresolved |
| `src/components/editor/plugins/toolbar/block-format/block-format-data.tsx` | Static module scan, 0 local imports, exports blockTypeToBlockName | unresolved |
| `src/components/editor/plugins/toolbar/block-format/format-bulleted-list.tsx` | Static module scan, 3 local imports, exports FormatBulletedList | unresolved |
| `src/components/editor/plugins/toolbar/block-format/format-check-list.tsx` | Static module scan, 3 local imports, exports FormatCheckList | unresolved |
| `src/components/editor/plugins/toolbar/block-format/format-code-block.tsx` | Static module scan, 3 local imports, exports FormatCodeBlock | unresolved |
| `src/components/editor/plugins/toolbar/block-format/format-heading.tsx` | Static module scan, 3 local imports, exports FormatHeading | unresolved |
| `src/components/editor/plugins/toolbar/block-format/format-numbered-list.tsx` | Static module scan, 3 local imports, exports FormatNumberedList | unresolved |
| `src/components/editor/plugins/toolbar/block-format/format-paragraph.tsx` | Static module scan, 3 local imports, exports FormatParagraph | unresolved |
| `src/components/editor/plugins/toolbar/block-format/format-quote.tsx` | Static module scan, 3 local imports, exports FormatQuote | unresolved |
| `src/components/editor/plugins/toolbar/block-insert-plugin.tsx` | Static module scan, 2 local imports, exports BlockInsertPlugin | unresolved |
| `src/components/editor/plugins/toolbar/block-insert/insert-collapsible-container.tsx` | Static module scan, 3 local imports, exports InsertCollapsibleContainer | unresolved |
| `src/components/editor/plugins/toolbar/block-insert/insert-columns-layout.tsx` | Static module scan, 3 local imports, exports InsertColumnsLayout | unresolved |
| `src/components/editor/plugins/toolbar/block-insert/insert-embeds.tsx` | Static module scan, 3 local imports, exports InsertEmbeds | unresolved |
| `src/components/editor/plugins/toolbar/block-insert/insert-equation.tsx` | Static module scan, 3 local imports, exports InsertEquation | unresolved |
| `src/components/editor/plugins/toolbar/block-insert/insert-excalidraw.tsx` | Static module scan, 3 local imports, exports InsertExcalidraw | unresolved |
| `src/components/editor/plugins/toolbar/block-insert/insert-horizontal-rule.tsx` | Static module scan, 2 local imports, exports InsertHorizontalRule | unresolved |
| `src/components/editor/plugins/toolbar/block-insert/insert-image.tsx` | Static module scan, 3 local imports, exports InsertImage | unresolved |
| `src/components/editor/plugins/toolbar/block-insert/insert-inline-image.tsx` | Static module scan, 3 local imports, exports InsertInlineImage | unresolved |
| `src/components/editor/plugins/toolbar/block-insert/insert-page-break.tsx` | Static module scan, 3 local imports, exports InsertPageBreak | unresolved |
| `src/components/editor/plugins/toolbar/block-insert/insert-poll.tsx` | Static module scan, 3 local imports, exports InsertPoll | unresolved |
| `src/components/editor/plugins/toolbar/block-insert/insert-table.tsx` | Static module scan, 3 local imports, exports InsertTable | unresolved |
| `src/components/editor/plugins/toolbar/clear-formatting-toolbar-plugin.tsx` | Static module scan, 2 local imports, exports ClearFormattingToolbarPlugin | unresolved |
| `src/components/editor/plugins/toolbar/code-language-toolbar-plugin.tsx` | Static module scan, 3 local imports, exports CodeLanguageToolbarPlugin | unresolved |
| `src/components/editor/plugins/toolbar/element-format-toolbar-plugin.tsx` | Static module scan, 5 local imports, exports ElementFormatToolbarPlugin | unresolved |
| `src/components/editor/plugins/toolbar/font-background-toolbar-plugin.tsx` | Static module scan, 3 local imports, exports FontBackgroundToolbarPlugin | unresolved |
| `src/components/editor/plugins/toolbar/font-color-toolbar-plugin.tsx` | Static module scan, 3 local imports, exports FontColorToolbarPlugin | unresolved |
| `src/components/editor/plugins/toolbar/font-family-toolbar-plugin.tsx` | Static module scan, 3 local imports, exports FontFamilyToolbarPlugin | unresolved |
| `src/components/editor/plugins/toolbar/font-format-toolbar-plugin.tsx` | Static module scan, 3 local imports, exports FontFormatToolbarPlugin | unresolved |
| `src/components/editor/plugins/toolbar/font-size-toolbar-plugin.tsx` | Static module scan, 4 local imports, exports FontSizeToolbarPlugin | unresolved |
| `src/components/editor/plugins/toolbar/history-toolbar-plugin.tsx` | Static module scan, 2 local imports, exports HistoryToolbarPlugin | unresolved |
| `src/components/editor/plugins/toolbar/link-toolbar-plugin.tsx` | Static module scan, 6 local imports, exports LinkToolbarPlugin | unresolved |
| `src/components/editor/plugins/toolbar/subsuper-toolbar-plugin.tsx` | Static module scan, 3 local imports, exports SubSuperToolbarPlugin | unresolved |
| `src/components/editor/plugins/toolbar/toolbar-plugin.tsx` | Static module scan, 2 local imports, exports ToolbarPlugin | unresolved |
| `src/components/editor/plugins/typing-pref-plugin.tsx` | Static module scan, 1 local imports, exports TypingPerfPlugin | unresolved |
| `src/components/editor/settings-dialog.tsx` | Static module scan, 7 local imports, exports models, SettingsDialog | unresolved |
| `src/components/editor/shared/can-use-dom.ts` | Static module scan, 0 local imports, exports CAN_USE_DOM | unresolved |
| `src/components/editor/shared/caret-from-point.ts` | Static module scan, 0 local imports, exports caretFromPoint | unresolved |
| `src/components/editor/shared/environment.ts` | Static module scan, 1 local imports, exports IS_APPLE, IS_FIREFOX, CAN_USE_BEFORE_INPUT, IS_SAFARI, IS_IOS | unresolved |
| `src/components/editor/shared/invariant.ts` | Static module scan, 0 local imports, exports invariant | unresolved |
| `src/components/editor/shared/normalize-class-names.ts` | Static module scan, 0 local imports, exports normalizeClassNames | unresolved |
| `src/components/editor/shared/react-patches.ts` | Static module scan, 0 local imports, exports startTransition | unresolved |
| `src/components/editor/shared/react-test-utils.ts` | Static module scan, 0 local imports, exports act | unresolved |
| `src/components/editor/shared/simple-diff-with-cursor.ts` | Static module scan, 0 local imports, exports simpleDiffWithCursor | unresolved |
| `src/components/editor/shared/use-layout-effect.ts` | Static module scan, 1 local imports | unresolved |
| `src/components/editor/shared/warn-only-once.ts` | Static module scan, 0 local imports, exports warnOnlyOnce | unresolved |
| `src/components/editor/themes/editor-theme.css` | Text indexed, 92 lines | — |
| `src/components/editor/themes/editor-theme.ts` | Static module scan, 1 local imports, exports editorTheme | unresolved |
| `src/components/editor/transformers/markdown-emoji-transformer.ts` | Static module scan, 1 local imports, exports EMOJI | unresolved |
| `src/components/editor/transformers/markdown-equation-transformer.ts` | Static module scan, 1 local imports, exports EQUATION | unresolved |
| `src/components/editor/transformers/markdown-hr-transformer.ts` | Static module scan, 0 local imports, exports HR | unresolved |
| `src/components/editor/transformers/markdown-image-transformer.ts` | Static module scan, 1 local imports, exports IMAGE | unresolved |
| `src/components/editor/transformers/markdown-table-transformer.ts` | Static module scan, 5 local imports, exports TABLE | unresolved |
| `src/components/editor/transformers/markdown-tweet-transformer.ts` | Static module scan, 1 local imports, exports TWEET | unresolved |
| `src/components/editor/transforms.ts` | Static module scan, 0 local imports, exports insertBlock, insertInlineElement, setBlockType, getBlockType | unresolved |
| `src/components/editor/use-chat.ts` | Static module scan, 1 local imports, exports useChat | unresolved |
| `src/components/editor/utils/collapsible.ts` | Static module scan, 0 local imports, exports setDomHiddenUntilFound, domOnBeforeMatch | unresolved |
| `src/components/editor/utils/doc-serialization.ts` | Static module scan, 0 local imports, exports docToHash, docFromHash | unresolved |
| `src/components/editor/utils/emoji-list.ts` | Static module scan, 0 local imports | unresolved |
| `src/components/editor/utils/get-dom-range-rect.ts` | Static module scan, 0 local imports, exports getDOMRangeRect | unresolved |
| `src/components/editor/utils/get-selected-node.ts` | Static module scan, 0 local imports, exports getSelectedNode | unresolved |
| `src/components/editor/utils/guard.ts` | Static module scan, 0 local imports, exports isHTMLElement | unresolved |
| `src/components/editor/utils/is-mobile-width.ts` | Static module scan, 0 local imports | unresolved |
| `src/components/editor/utils/set-floating-elem-position-for-link-editor.ts` | Static module scan, 0 local imports, exports setFloatingElemPositionForLinkEditor | unresolved |
| `src/components/editor/utils/set-floating-elem-position.ts` | Static module scan, 0 local imports, exports setFloatingElemPosition | unresolved |
| `src/components/editor/utils/swipe.ts` | Static module scan, 0 local imports, exports addSwipeLeftListener, addSwipeRightListener, addSwipeUpListener, addSwipeDownListener | unresolved |
| `src/components/editor/utils/url.ts` | Static module scan, 0 local imports, exports sanitizeUrl, validateUrl | unresolved |
| `src/components/error-boundary.tsx` | Static module scan, 0 local imports, exports ErrorFallbackProps, GlobalErrorBoundaryProps, GlobalErrorBoundary, ErrorBoundary | unresolved |
| `src/components/error-boundary/chunk-error-handler.tsx` | Static module scan, 0 local imports, exports ChunkErrorHandler | reachable |
| `src/components/error-config-manager.tsx` | Static module scan, 9 local imports, exports ErrorConfigManager | unresolved |
| `src/components/error-dashboard.tsx` | Static module scan, 13 local imports, exports ErrorDashboard, ErrorStatusIndicator, ErrorRecoveryButton | unresolved |
| `src/components/error-fallback-components.tsx` | Static module scan, 8 local imports, exports SmartRetryErrorFallback, MinimalErrorFallback, LoadingErrorFallback, CriticalErrorFallback, PerformanceErrorFallback | unresolved |
| `src/components/example-generator.tsx` | Static module scan, 5 local imports, exports ExampleGenerator | unresolved |
| `src/components/feature-error-boundaries.tsx` | Static module scan, 5 local imports, exports AIErrorBoundary, FormErrorBoundary, DataLoadingErrorBoundary, SearchErrorBoundary, BillingErrorBoundary | unresolved |
| `src/components/file-type-detector.tsx` | Static module scan, 2 local imports, exports FileTypeDetector | unresolved |
| `src/components/image-error-provider.tsx` | Static module scan, 1 local imports, exports ImageErrorProvider | unresolved |
| `src/components/inbox/smart-inbox.tsx` | Static module scan, 8 local imports, exports SmartInbox | reachable |
| `src/components/index.ts` | Static module scan, 0 local imports | unresolved |
| `src/components/landing-page-client.tsx` | Static module scan, 2 local imports, exports LandingPageClient | reachable |
| `src/components/layout/app-layout.tsx` | Static module scan, 1 local imports, exports AppLayout | reachable |
| `src/components/layout/auth-frame.tsx` | Static module scan, 0 local imports, exports clerkArchiveAppearance, AuthFrame | reachable |
| `src/components/layout/header-search.tsx` | Static module scan, 7 local imports, exports HeaderSearch | reachable |
| `src/components/layout/header.tsx` | Static module scan, 5 local imports, exports Header | reachable |
| `src/components/layout/index.ts` | Static module scan, 5 local imports | reachable |
| `src/components/layout/lifekeeper-shell.tsx` | Static module scan, 5 local imports, exports LifekeeperShellProps, LifekeeperShell | reachable |
| `src/components/layout/page-header.tsx` | Static module scan, 2 local imports, exports PageHeader, PageHeaderActions | reachable |
| `src/components/layout/sidebar.tsx` | Static module scan, 4 local imports, exports Sidebar | reachable |
| `src/components/life-graph/connection-link.tsx` | Static module scan, 2 local imports, exports ConnectionLink | reachable |
| `src/components/life-graph/life-graph-panel.tsx` | Static module scan, 4 local imports, exports LifeGraphPanel | reachable |
| `src/components/life-graph/use-linked-record.ts` | Static module scan, 0 local imports, exports useLinkedRecord | reachable |
| `src/components/loading-provider.tsx` | Static module scan, 1 local imports, exports useLoading, LoadingProvider, usePageLoading, useComponentLoading | unresolved |
| `src/components/loading-wrapper.tsx` | Static module scan, 2 local imports, exports LoadingWrapper | unresolved |
| `src/components/logs-activity-feed.tsx` | Static module scan, 7 local imports, exports LogsActivityFeed | unresolved |
| `src/components/logs-insights.tsx` | Static module scan, 3 local imports, exports LogsInsights | unresolved |
| `src/components/logs-stats-cards.tsx` | Static module scan, 1 local imports, exports LogsStatsCards | unresolved |
| `src/components/logs-timeline.tsx` | Static module scan, 3 local imports, exports LogsTimeline | unresolved |
| `src/components/logs/logs-activity-feed.tsx` | Static module scan, 7 local imports, exports LogsActivityFeed | reachable |
| `src/components/logs/logs-insights.tsx` | Static module scan, 3 local imports, exports LogsInsights | reachable |
| `src/components/logs/logs-stats-cards.tsx` | Static module scan, 1 local imports, exports LogsStatsCards | reachable |
| `src/components/logs/logs-timeline.tsx` | Static module scan, 3 local imports, exports LogsTimeline | unresolved |
| `src/components/markdown-joiner-transform.ts` | Static module scan, 1 local imports | unresolved |
| `src/components/navigation/global-search-dialog.tsx` | Static module scan, 3 local imports, exports GlobalSearchDialogProps, GlobalSearchDialog | reachable |
| `src/components/navigation/lifekeeper-header.tsx` | Static module scan, 4 local imports, exports LifekeeperHeader | reachable |
| `src/components/navigation/lifekeeper-sidebar.tsx` | Static module scan, 3 local imports, exports LifekeeperSidebarProps, LifekeeperSidebar | reachable |
| `src/components/navigation/notification-popover.tsx` | Static module scan, 5 local imports, exports NotificationItem, NotificationPopover | reachable |
| `src/components/notification-wrapper.tsx` | Static module scan, 2 local imports, exports NotificationWrapper | unresolved |
| `src/components/performance-metrics.tsx` | Static module scan, 4 local imports, exports PerformanceMetrics | unresolved |
| `src/components/performance-monitor.tsx` | Static module scan, 0 local imports, exports PerformanceMonitor | unresolved |
| `src/components/pricing-plan-manager.tsx` | Static module scan, 13 local imports, exports PricingPlanManager | unresolved |
| `src/components/providers/data-initializer.tsx` | Static module scan, 4 local imports, exports DataInitializer | unresolved |
| `src/components/providers/image-error-provider.tsx` | Static module scan, 1 local imports, exports ImageErrorProvider | unresolved |
| `src/components/providers/loading-provider.tsx` | Static module scan, 0 local imports, exports useLoading, LoadingProvider, usePageLoading, useComponentLoading | reachable |
| `src/components/providers/loading-wrapper.tsx` | Static module scan, 2 local imports, exports LoadingWrapper | unresolved |
| `src/components/providers/notification-wrapper.tsx` | Static module scan, 2 local imports, exports NotificationWrapper | unresolved |
| `src/components/providers/performance-monitor.tsx` | Static module scan, 0 local imports, exports PerformanceMonitor | unresolved |
| `src/components/providers/query-provider.tsx` | Static module scan, 0 local imports, exports QueryProvider | reachable |
| `src/components/providers/store-initializer.tsx` | Static module scan, 3 local imports, exports StoreInitializer | unresolved |
| `src/components/providers/theme-provider.tsx` | Static module scan, 0 local imports, exports ThemeProvider | reachable |
| `src/components/quality-metrics-dashboard.tsx` | Static module scan, 4 local imports, exports QualityMetricsDashboard | unresolved |
| `src/components/records/action-center.tsx` | Static module scan, 7 local imports, exports ActionCenter | reachable |
| `src/components/records/assets-panel.tsx` | Static module scan, 13 local imports, exports AssetsPanel | reachable |
| `src/components/records/bills-panel.tsx` | Static module scan, 13 local imports, exports BillsPanel | reachable |
| `src/components/records/convert-document-dialog.tsx` | Static module scan, 8 local imports, exports ConvertDocumentDialog | reachable |
| `src/components/records/document-picker.tsx` | Static module scan, 2 local imports, exports DocumentPicker | reachable |
| `src/components/records/evidence-workspace.tsx` | Static module scan, 9 local imports, exports EvidenceWorkspace | reachable |
| `src/components/records/important-dates-panel.tsx` | Static module scan, 11 local imports, exports ImportantDatesPanel | reachable |
| `src/components/records/insights-workspace.tsx` | Static module scan, 4 local imports, exports InsightsWorkspace | reachable |
| `src/components/records/personal-records-hub.tsx` | Static module scan, 10 local imports, exports PersonalRecordsHub | reachable |
| `src/components/records/readiness-workspace.tsx` | Static module scan, 9 local imports, exports ReadinessWorkspace | reachable |
| `src/components/records/record-detail-drawer.tsx` | Static module scan, 4 local imports, exports DetailFieldItem, DetailLinkedRecord, RecordDetailDrawer | reachable |
| `src/components/records/subscriptions-panel.tsx` | Static module scan, 13 local imports, exports SubscriptionsPanel | reachable |
| `src/components/records/types.ts` | Static module scan, 1 local imports, exports LinkedDocumentSummary, LinkedImportantDateSummary, SubscriptionRecord, BillRecord, WarrantyRecord | reachable |
| `src/components/records/warranties-panel.tsx` | Static module scan, 13 local imports, exports WarrantiesPanel | reachable |
| `src/components/reminders/ai-suggestions-dialog.tsx` | Static module scan, 5 local imports, exports AISuggestionsDialog | reachable |
| `src/components/reminders/calendar-view.tsx` | Static module scan, 2 local imports, exports CalendarView | reachable |
| `src/components/reminders/create-edit-reminder-dialog.tsx` | Static module scan, 8 local imports, exports CreateEditReminderDialog | reachable |
| `src/components/reminders/notification-preferences-dialog.tsx` | Static module scan, 5 local imports, exports NotificationPreferencesDialog | reachable |
| `src/components/reminders/reminder-detail-drawer.tsx` | Static module scan, 5 local imports, exports ReminderDetailDrawer | reachable |
| `src/components/reminders/reminders-dashboard.tsx` | Static module scan, 16 local imports, exports RemindersDashboard | reachable |
| `src/components/reminders/snooze-reminder-dialog.tsx` | Static module scan, 5 local imports, exports SnoozeReminderDialog | reachable |
| `src/components/reminders/timeline-view.tsx` | Static module scan, 3 local imports, exports TimelineView | reachable |
| `src/components/reminders/types.ts` | Static module scan, 2 local imports, exports ReminderItem, TimelineViewMode, CATEGORY_BADGE_STYLE, PRIORITY_BADGE_STYLE, STATUS_BADGE_STYLE | reachable |
| `src/components/store-initializer.tsx` | Static module scan, 3 local imports, exports StoreInitializer | unresolved |
| `src/components/ui/ai-chat-editor.tsx` | Static module scan, 2 local imports, exports AIChatEditor | unresolved |
| `src/components/ui/ai-editor.tsx` | Static module scan, 4 local imports, exports AIEditorProps, AIEditor | unresolved |
| `src/components/ui/ai-menu.tsx` | Static module scan, 6 local imports, exports AIMenu, AIMenuItems, AILoadingBar | unresolved |
| `src/components/ui/ai-node.tsx` | Static module scan, 1 local imports, exports AILeaf, AIAnchorElement | unresolved |
| `src/components/ui/ai-toolbar-button.tsx` | Static module scan, 1 local imports, exports AIToolbarButton | unresolved |
| `src/components/ui/alert-dialog.tsx` | Static module scan, 2 local imports | unresolved |
| `src/components/ui/alert.tsx` | Static module scan, 1 local imports | reachable |
| `src/components/ui/align-toolbar-button.tsx` | Static module scan, 2 local imports, exports AlignToolbarButton | unresolved |
| `src/components/ui/auth-debug.tsx` | Static module scan, 3 local imports, exports AuthDebug | unresolved |
| `src/components/ui/authenticated-image.tsx` | Static module scan, 2 local imports, exports AuthenticatedImage | unresolved |
| `src/components/ui/avatar.tsx` | Static module scan, 1 local imports | unresolved |
| `src/components/ui/badge.tsx` | Static module scan, 1 local imports, exports BadgeProps | reachable |
| `src/components/ui/block-context-menu.tsx` | Static module scan, 2 local imports, exports BlockContextMenu | unresolved |
| `src/components/ui/block-discussion.tsx` | Static module scan, 7 local imports, exports BlockDiscussion | unresolved |
| `src/components/ui/block-draggable.tsx` | Static module scan, 3 local imports, exports BlockDraggable | unresolved |
| `src/components/ui/block-list-static.tsx` | Static module scan, 1 local imports, exports BlockListStatic | unresolved |
| `src/components/ui/block-list.tsx` | Static module scan, 2 local imports, exports BlockList | unresolved |
| `src/components/ui/block-selection.tsx` | Static module scan, 0 local imports, exports blockSelectionVariants, BlockSelection | unresolved |
| `src/components/ui/block-suggestion.tsx` | Static module scan, 6 local imports, exports ResolvedSuggestion, BlockSuggestion, BlockSuggestionCard, useResolveSuggestion, isResolvedSuggestion | unresolved |
| `src/components/ui/blockquote-node-static.tsx` | Static module scan, 0 local imports, exports BlockquoteElementStatic | unresolved |
| `src/components/ui/blockquote-node.tsx` | Static module scan, 0 local imports, exports BlockquoteElement | unresolved |
| `src/components/ui/breadcrumbs.tsx` | Static module scan, 1 local imports, exports Breadcrumbs | unresolved |
| `src/components/ui/button.tsx` | Static module scan, 1 local imports, exports ButtonProps | reachable |
| `src/components/ui/cache-status.tsx` | Static module scan, 3 local imports, exports CacheStatus, UsageStatsCard | unresolved |
| `src/components/ui/calendar.tsx` | Static module scan, 2 local imports, exports CalendarProps | unresolved |
| `src/components/ui/callout-node-static.tsx` | Static module scan, 1 local imports, exports CalloutElementStatic | unresolved |
| `src/components/ui/callout-node.tsx` | Static module scan, 3 local imports, exports CalloutElement | unresolved |
| `src/components/ui/caption.tsx` | Static module scan, 2 local imports, exports Caption, CaptionTextarea, CaptionButton | unresolved |
| `src/components/ui/card.tsx` | Static module scan, 1 local imports | reachable |
| `src/components/ui/chart.tsx` | Static module scan, 1 local imports, exports ChartConfig | unresolved |
| `src/components/ui/checkbox.tsx` | Static module scan, 1 local imports | unresolved |
| `src/components/ui/code-block-node-static.tsx` | Static module scan, 0 local imports, exports CodeBlockElementStatic, CodeLineElementStatic, CodeSyntaxLeafStatic | unresolved |
| `src/components/ui/code-block-node.tsx` | Static module scan, 4 local imports, exports CodeBlockElement, CodeLineElement, CodeSyntaxLeaf | unresolved |
| `src/components/ui/code-node-static.tsx` | Static module scan, 0 local imports, exports CodeLeafStatic | unresolved |
| `src/components/ui/code-node.tsx` | Static module scan, 0 local imports, exports CodeLeaf | unresolved |
| `src/components/ui/collapsible.tsx` | Static module scan, 0 local imports | unresolved |
| `src/components/ui/column-node-static.tsx` | Static module scan, 0 local imports, exports ColumnElementStatic, ColumnGroupElementStatic | unresolved |
| `src/components/ui/column-node.tsx` | Static module scan, 5 local imports, exports ColumnElement, ColumnGroupElement | unresolved |
| `src/components/ui/command.tsx` | Static module scan, 2 local imports | reachable |
| `src/components/ui/comment-node-static.tsx` | Static module scan, 0 local imports, exports CommentLeafStatic | unresolved |
| `src/components/ui/comment-node.tsx` | Static module scan, 2 local imports, exports CommentLeaf | unresolved |
| `src/components/ui/comment-toolbar-button.tsx` | Static module scan, 2 local imports, exports CommentToolbarButton | unresolved |
| `src/components/ui/comment.tsx` | Static module scan, 7 local imports, exports TComment, Comment, CommentCreateForm, formatCommentDate | unresolved |
| `src/components/ui/comments-provider.tsx` | Static module scan, 0 local imports, exports CommentsProvider | unresolved |
| `src/components/ui/component-loader.tsx` | Static module scan, 2 local imports, exports ComponentLoader, FormSkeleton, TableSkeleton, CardListSkeleton, SaveIndicator | unresolved |
| `src/components/ui/confirmation-dialog.tsx` | Static module scan, 2 local imports, exports ConfirmationDialogProps, ConfirmationDialog | reachable |
| `src/components/ui/content-skeleton.tsx` | Static module scan, 2 local imports, exports ContentSkeleton | unresolved |
| `src/components/ui/context-menu.tsx` | Static module scan, 1 local imports | unresolved |
| `src/components/ui/cursor-overlay.tsx` | Static module scan, 1 local imports, exports CursorOverlay | unresolved |
| `src/components/ui/date-node-static.tsx` | Static module scan, 0 local imports, exports DateElementStatic | unresolved |
| `src/components/ui/date-node.tsx` | Static module scan, 3 local imports, exports DateElement | unresolved |
| `src/components/ui/date-picker-range.tsx` | Static module scan, 4 local imports, exports DatePickerWithRange | unresolved |
| `src/components/ui/date-picker.tsx` | Static module scan, 4 local imports, exports DatePickerProps, DatePicker, DatePickerPresets, YearPickerProps, YearPicker | unresolved |
| `src/components/ui/date-time-picker.tsx` | Static module scan, 5 local imports, exports DateRange, DateTimePickerMode, DateTimePickerProps, DateTimePicker, SingleDatePicker | reachable |
| `src/components/ui/dialog.tsx` | Static module scan, 1 local imports | reachable |
| `src/components/ui/dropdown-menu.tsx` | Static module scan, 1 local imports | reachable |
| `src/components/ui/editable-badge-input.tsx` | Static module scan, 1 local imports, exports EditableBadgeInput | unresolved |
| `src/components/ui/editor-static.tsx` | Static module scan, 1 local imports, exports editorVariants, EditorStatic | unresolved |
| `src/components/ui/editor.tsx` | Static module scan, 1 local imports, exports EditorContainer, EditorProps, Editor, EditorView | unresolved |
| `src/components/ui/emoji-node.tsx` | Static module scan, 2 local imports, exports EmojiInputElement | unresolved |
| `src/components/ui/emoji-toolbar-button.tsx` | Static module scan, 4 local imports, exports EmojiToolbarButton, EmojiPopover, EmojiPicker | unresolved |
| `src/components/ui/empty-state.tsx` | Static module scan, 2 local imports, exports EmptyStateProps, EmptyState | reachable |
| `src/components/ui/enhanced-markdown.tsx` | Static module scan, 1 local imports, exports EnhancedMarkdown | unresolved |
| `src/components/ui/env-check.tsx` | Static module scan, 2 local imports, exports EnvCheck | unresolved |
| `src/components/ui/equation-node-static.tsx` | Static module scan, 1 local imports, exports EquationElementStatic, InlineEquationElementStatic | unresolved |
| `src/components/ui/equation-node.tsx` | Static module scan, 3 local imports, exports EquationElement, InlineEquationElement | unresolved |
| `src/components/ui/equation-toolbar-button.tsx` | Static module scan, 1 local imports, exports InlineEquationToolbarButton | unresolved |
| `src/components/ui/error-boundary.tsx` | Static module scan, 0 local imports, exports useErrorBoundary, SilentErrorBoundary | unresolved |
| `src/components/ui/export-toolbar-button.tsx` | Static module scan, 4 local imports, exports ExportToolbarButton | unresolved |
| `src/components/ui/filter-select.tsx` | Static module scan, 6 local imports, exports FilterOption, FilterSelect | reachable |
| `src/components/ui/fixed-toolbar-buttons.tsx` | Static module scan, 22 local imports, exports FixedToolbarButtons | unresolved |
| `src/components/ui/fixed-toolbar.tsx` | Static module scan, 2 local imports, exports FixedToolbar | unresolved |
| `src/components/ui/floating-toolbar-buttons.tsx` | Static module scan, 9 local imports, exports FloatingToolbarButtons | unresolved |
| `src/components/ui/floating-toolbar.tsx` | Static module scan, 2 local imports, exports FloatingToolbar | unresolved |
| `src/components/ui/folder-hierarchy-item.tsx` | Static module scan, 1 local imports, exports FolderHierarchyItem, useFolderHierarchy | unresolved |
| `src/components/ui/folder-selector.tsx` | Static module scan, 2 local imports, exports FolderSelector | unresolved |
| `src/components/ui/font-color-toolbar-button.tsx` | Static module scan, 5 local imports, exports FontColorToolbarButton, ColorDropdownMenuItems, DEFAULT_COLORS | unresolved |
| `src/components/ui/font-size-toolbar-button.tsx` | Static module scan, 3 local imports, exports FontSizeToolbarButton | unresolved |
| `src/components/ui/form-field-enhanced.tsx` | Static module scan, 3 local imports, exports FormFieldEnhancedProps, FormFieldEnhanced, MultiStepProgressProps, MultiStepProgress, ValidationSummaryProps | unresolved |
| `src/components/ui/form-field.tsx` | Static module scan, 8 local imports, exports FormFieldProps, FormField, FormInputProps, FormInput, FormTextareaProps | unresolved |
| `src/components/ui/form.tsx` | Static module scan, 2 local imports | unresolved |
| `src/components/ui/full-ai-editor.tsx` | Static module scan, 4 local imports, exports FullAIEditorProps, FullAIEditor | unresolved |
| `src/components/ui/ghost-text.tsx` | Static module scan, 0 local imports, exports GhostText | unresolved |
| `src/components/ui/government-badges.tsx` | Static module scan, 3 local imports, exports SecurityClearanceBadgeProps, SecurityClearanceBadge, ContractTypeBadgeProps, ContractTypeBadge, AgencyBadgeProps | unresolved |
| `src/components/ui/heading-node-static.tsx` | Static module scan, 0 local imports, exports HeadingElementStatic, H1ElementStatic, H2ElementStatic, H3ElementStatic, H4ElementStatic | unresolved |
| `src/components/ui/heading-node.tsx` | Static module scan, 0 local imports, exports HeadingElement, H1Element, H2Element, H3Element, H4Element | unresolved |
| `src/components/ui/highlight-node-static.tsx` | Static module scan, 0 local imports, exports HighlightLeafStatic | unresolved |
| `src/components/ui/highlight-node.tsx` | Static module scan, 0 local imports, exports HighlightLeaf | unresolved |
| `src/components/ui/history-toolbar-button.tsx` | Static module scan, 1 local imports, exports RedoToolbarButton, UndoToolbarButton | unresolved |
| `src/components/ui/hover-card.tsx` | Static module scan, 1 local imports | reachable |
| `src/components/ui/hr-node-static.tsx` | Static module scan, 1 local imports, exports HrElementStatic | unresolved |
| `src/components/ui/hr-node.tsx` | Static module scan, 1 local imports, exports HrElement | unresolved |
| `src/components/ui/image-upload.tsx` | Static module scan, 5 local imports, exports ImageUpload | unresolved |
| `src/components/ui/import-toolbar-button.tsx` | Static module scan, 2 local imports, exports ImportToolbarButton | unresolved |
| `src/components/ui/indent-toolbar-button.tsx` | Static module scan, 1 local imports, exports IndentToolbarButton, OutdentToolbarButton | unresolved |
| `src/components/ui/index.ts` | Static module scan, 18 local imports | unresolved |
| `src/components/ui/inline-combobox.tsx` | Static module scan, 1 local imports | unresolved |
| `src/components/ui/input.tsx` | Static module scan, 1 local imports | reachable |
| `src/components/ui/insert-toolbar-button.tsx` | Static module scan, 3 local imports, exports InsertToolbarButton | unresolved |
| `src/components/ui/interactive-roadmap.tsx` | Static module scan, 0 local imports, exports InteractiveRoadmap | unresolved |
| `src/components/ui/kbd-node-static.tsx` | Static module scan, 0 local imports, exports KbdLeafStatic | unresolved |
| `src/components/ui/kbd-node.tsx` | Static module scan, 0 local imports, exports KbdLeaf | unresolved |
| `src/components/ui/label.tsx` | Static module scan, 1 local imports | reachable |
| `src/components/ui/line-height-toolbar-button.tsx` | Static module scan, 2 local imports, exports LineHeightToolbarButton | unresolved |
| `src/components/ui/link-node-static.tsx` | Static module scan, 0 local imports, exports LinkElementStatic | unresolved |
| `src/components/ui/link-node.tsx` | Static module scan, 0 local imports, exports LinkElement | unresolved |
| `src/components/ui/link-toolbar-button.tsx` | Static module scan, 1 local imports, exports LinkToolbarButton | unresolved |
| `src/components/ui/link-toolbar.tsx` | Static module scan, 2 local imports, exports LinkFloatingToolbar | unresolved |
| `src/components/ui/list-toolbar-button.tsx` | Static module scan, 2 local imports, exports BulletedListToolbarButton, NumberedListToolbarButton, TodoListToolbarButton | unresolved |
| `src/components/ui/mark-toolbar-button.tsx` | Static module scan, 1 local imports, exports MarkToolbarButton | unresolved |
| `src/components/ui/media-audio-node-static.tsx` | Static module scan, 0 local imports, exports AudioElementStatic | unresolved |
| `src/components/ui/media-audio-node.tsx` | Static module scan, 1 local imports, exports AudioElement | unresolved |
| `src/components/ui/media-embed-node.tsx` | Static module scan, 4 local imports, exports MediaEmbedElement | unresolved |
| `src/components/ui/media-file-node-static.tsx` | Static module scan, 0 local imports, exports FileElementStatic | unresolved |
| `src/components/ui/media-file-node.tsx` | Static module scan, 1 local imports, exports FileElement | unresolved |
| `src/components/ui/media-image-node-static.tsx` | Static module scan, 1 local imports, exports ImageElementStatic | unresolved |
| `src/components/ui/media-image-node.tsx` | Static module scan, 4 local imports, exports ImageElement | unresolved |
| `src/components/ui/media-placeholder-node.tsx` | Static module scan, 3 local imports, exports PlaceholderElement, ImageProgress | unresolved |
| `src/components/ui/media-preview-dialog.tsx` | Static module scan, 1 local imports, exports MediaPreviewDialog | unresolved |
| `src/components/ui/media-toolbar-button.tsx` | Static module scan, 4 local imports, exports MediaToolbarButton | unresolved |
| `src/components/ui/media-toolbar.tsx` | Static module scan, 4 local imports, exports MediaToolbar | unresolved |
| `src/components/ui/media-upload-toast.tsx` | Static module scan, 0 local imports, exports MediaUploadToast | unresolved |
| `src/components/ui/media-video-node-static.tsx` | Static module scan, 0 local imports, exports VideoElementStatic | unresolved |
| `src/components/ui/media-video-node.tsx` | Static module scan, 3 local imports, exports VideoElement | unresolved |
| `src/components/ui/mention-combobox.tsx` | Static module scan, 0 local imports, exports MentionCombobox | unresolved |
| `src/components/ui/mention-node-static.tsx` | Static module scan, 1 local imports, exports MentionElementStatic | unresolved |
| `src/components/ui/mention-node.tsx` | Static module scan, 3 local imports, exports MentionElement, MentionInputElement | unresolved |
| `src/components/ui/mode-toolbar-button.tsx` | Static module scan, 2 local imports, exports ModeToolbarButton | unresolved |
| `src/components/ui/more-toolbar-button.tsx` | Static module scan, 2 local imports, exports MoreToolbarButton | unresolved |
| `src/components/ui/move-to-folder.tsx` | Static module scan, 3 local imports, exports MoveToFolder | unresolved |
| `src/components/ui/navigation-menu.tsx` | Static module scan, 1 local imports | unresolved |
| `src/components/ui/notification-badge.tsx` | Static module scan, 6 local imports, exports NotificationBadge | reachable |
| `src/components/ui/official-plate-ai-editor.tsx` | Static module scan, 2 local imports, exports OfficialPlateAIEditorProps, OfficialPlateAIEditor | unresolved |
| `src/components/ui/page-skeleton.tsx` | Static module scan, 2 local imports, exports PageSkeleton, ProfileSkeleton | unresolved |
| `src/components/ui/paragraph-node-static.tsx` | Static module scan, 1 local imports, exports ParagraphElementStatic | unresolved |
| `src/components/ui/paragraph-node.tsx` | Static module scan, 1 local imports, exports ParagraphElement | unresolved |
| `src/components/ui/phone-input.tsx` | Static module scan, 2 local imports, exports PhoneNumberInput | unresolved |
| `src/components/ui/plate-editor.tsx` | Static module scan, 4 local imports, exports PlateEditorProps, PlateEditor | unresolved |
| `src/components/ui/popover.tsx` | Static module scan, 1 local imports | reachable |
| `src/components/ui/pricing-table.tsx` | Static module scan, 6 local imports, exports PricingTable | unresolved |
| `src/components/ui/processing-progress.tsx` | Static module scan, 4 local imports, exports ProcessingStep, ProcessingProgressProps, ProcessingProgress | unresolved |
| `src/components/ui/processing-status.tsx` | Static module scan, 3 local imports, exports ProcessingStatusProps, ProcessingStatus, useDocumentStatus | unresolved |
| `src/components/ui/progress.tsx` | Static module scan, 1 local imports | reachable |
| `src/components/ui/public-opportunity-card.tsx` | Static module scan, 4 local imports, exports PublicOpportunityCard | unresolved |
| `src/components/ui/radio-group.tsx` | Static module scan, 1 local imports | unresolved |
| `src/components/ui/resize-handle.tsx` | Static module scan, 1 local imports, exports mediaResizeHandleVariants, ResizeHandle, Resizable | unresolved |
| `src/components/ui/rich-text-editor.tsx` | Static module scan, 1 local imports, exports RichTextEditorProps, RichTextEditor | unresolved |
| `src/components/ui/safe-image.tsx` | Static module scan, 2 local imports, exports SafeImage | unresolved |
| `src/components/ui/scoring-method-selector.tsx` | Static module scan, 5 local imports, exports ScoringMethodSelector | unresolved |
| `src/components/ui/scroll-area.tsx` | Static module scan, 1 local imports | reachable |
| `src/components/ui/search-filter-bar.tsx` | Static module scan, 3 local imports, exports SearchFilterBarProps, SearchFilterBar | unresolved |
| `src/components/ui/search-help.tsx` | Static module scan, 3 local imports, exports SearchHelp | unresolved |
| `src/components/ui/search-highlight.tsx` | Static module scan, 1 local imports, exports SearchHighlight, containsSearchQuery, getSearchRelevance, useSearchHighlight | unresolved |
| `src/components/ui/search-input.tsx` | Static module scan, 2 local imports, exports SearchInputProps | reachable |
| `src/components/ui/select.tsx` | Static module scan, 1 local imports | reachable |
| `src/components/ui/separator.tsx` | Static module scan, 1 local imports | reachable |
| `src/components/ui/sheet.tsx` | Static module scan, 1 local imports | reachable |
| `src/components/ui/sign-in-prompt.tsx` | Static module scan, 2 local imports, exports SignInPrompt | unresolved |
| `src/components/ui/simple-calendar.tsx` | Static module scan, 3 local imports, exports SimpleCalendar | reachable |
| `src/components/ui/simple-text-editor.tsx` | Static module scan, 2 local imports, exports SimpleTextEditor | unresolved |
| `src/components/ui/skeleton.tsx` | Static module scan, 1 local imports | reachable |
| `src/components/ui/slash-node.tsx` | Static module scan, 2 local imports, exports SlashInputElement | unresolved |
| `src/components/ui/slider.tsx` | Static module scan, 1 local imports | unresolved |
| `src/components/ui/stable-editor.tsx` | Static module scan, 1 local imports, exports StableEditorProps, StableEditor | unresolved |
| `src/components/ui/status-indicator.tsx` | Static module scan, 1 local imports, exports StatusIndicatorProps, StatusIndicator, PulseIndicatorProps, PulseIndicator, LoadingDotsProps | unresolved |
| `src/components/ui/suggestion-node-static.tsx` | Static module scan, 1 local imports, exports SuggestionLeafStatic | unresolved |
| `src/components/ui/suggestion-node.tsx` | Static module scan, 2 local imports, exports SuggestionLeaf, SuggestionLineBreak | unresolved |
| `src/components/ui/suggestion-toolbar-button.tsx` | Static module scan, 2 local imports, exports SuggestionToolbarButton | unresolved |
| `src/components/ui/switch.tsx` | Static module scan, 1 local imports | reachable |
| `src/components/ui/table-icons.tsx` | Static module scan, 0 local imports, exports BorderAllIcon, BorderBottomIcon, BorderLeftIcon, BorderNoneIcon, BorderRightIcon | unresolved |
| `src/components/ui/table-node-static.tsx` | Static module scan, 1 local imports, exports TableElementStatic, TableRowElementStatic, TableCellElementStatic, TableCellHeaderElementStatic | unresolved |
| `src/components/ui/table-node.tsx` | Static module scan, 9 local imports, exports TableElement, TableRowElement, TableCellElement, TableCellHeaderElement | unresolved |
| `src/components/ui/table-toolbar-button.tsx` | Static module scan, 3 local imports, exports TableToolbarButton | unresolved |
| `src/components/ui/table.tsx` | Static module scan, 1 local imports | reachable |
| `src/components/ui/tabs.tsx` | Static module scan, 1 local imports | reachable |
| `src/components/ui/text-editor.tsx` | Static module scan, 2 local imports, exports TextEditor | unresolved |
| `src/components/ui/textarea.tsx` | Static module scan, 1 local imports | reachable |
| `src/components/ui/theme-toggle.tsx` | Static module scan, 2 local imports, exports ThemeToggle | reachable |
| `src/components/ui/timezone-select.tsx` | Static module scan, 6 local imports, exports TimezoneSelect, TimezoneDisplay | unresolved |
| `src/components/ui/toast.tsx` | Static module scan, 2 local imports | reachable |
| `src/components/ui/toc-node-static.tsx` | Static module scan, 1 local imports, exports TocElementStatic | unresolved |
| `src/components/ui/toc-node.tsx` | Static module scan, 1 local imports, exports TocElement | unresolved |
| `src/components/ui/toggle-group.tsx` | Static module scan, 2 local imports | unresolved |
| `src/components/ui/toggle-node-static.tsx` | Static module scan, 0 local imports, exports ToggleElementStatic | unresolved |
| `src/components/ui/toggle-node.tsx` | Static module scan, 1 local imports, exports ToggleElement | unresolved |
| `src/components/ui/toggle-toolbar-button.tsx` | Static module scan, 1 local imports, exports ToggleToolbarButton | unresolved |
| `src/components/ui/toggle.tsx` | Static module scan, 1 local imports | unresolved |
| `src/components/ui/toolbar.tsx` | Static module scan, 5 local imports, exports Toolbar, ToolbarToggleGroup, ToolbarLink, ToolbarSeparator, ToolbarButton | unresolved |
| `src/components/ui/tooltip.tsx` | Static module scan, 1 local imports | reachable |
| `src/components/ui/turn-into-toolbar-button.tsx` | Static module scan, 3 local imports, exports turnIntoItems, TurnIntoToolbarButton | unresolved |
| `src/components/ui/usage-warning.tsx` | Static module scan, 3 local imports, exports UsageWarning, UsageLimitDialog, UsageProgress | reachable |
| `src/components/ui/user-timezone-settings.tsx` | Static module scan, 7 local imports, exports UserTimezoneSettings, CompactUserTimezoneSelect | unresolved |
| `src/components/uploadthing.ts` | Static module scan, 2 local imports | reachable |
| `src/components/use-debounce.ts` | Static module scan, 0 local imports, exports useDebounce | unresolved |
| `src/components/use-is-touch-device.ts` | Static module scan, 0 local imports, exports useIsTouchDevice | unresolved |
| `src/components/use-mounted.ts` | Static module scan, 1 local imports | unresolved |
| `src/components/use-upload-file.ts` | Static module scan, 0 local imports, exports UploadState, UseUploadFileOptions, useUploadFile | unresolved |
| `src/contexts/badge-notification-context.tsx` | Static module scan, 1 local imports, exports BadgeNotification, BadgeNotificationProvider, useBadgeNotifications | reachable |
| `src/contexts/global-error-context.tsx` | Static module scan, 4 local imports, exports GlobalErrorState, GlobalErrorAction, GlobalErrorProvider, useGlobalError, useSystemHealth | unresolved |
| `src/contexts/notification-context.tsx` | Static module scan, 2 local imports, exports NotificationOptions, NotificationProvider, useOptionalNotifications, useNotifications, useNotify | reachable |
| `src/data/government/competencies/competencies.json` | Text indexed, 37 lines | — |
| `src/data/timezones/timezones.json` | Text indexed, 337 lines | — |
| `src/document-processing.ts` | Static module scan, 0 local imports, exports DocumentProcessingStatus, DocumentProcessingStatusType, DocumentType, DocumentTypeType, ScoringCriteria | reachable |
| `src/documents.ts` | Static module scan, 0 local imports, exports ProcessingStatus, DocumentType, ContractType, WorkflowStatus, SecurityClassification | reachable |
| `src/global-error-context.tsx` | Static module scan, 4 local imports, exports GlobalErrorState, GlobalErrorAction, GlobalErrorProvider, useGlobalError, useSystemHealth | unresolved |
| `src/hooks/ai/use-ab-test.ts` | Static module scan, 1 local imports, exports UseABTestOptions, UseABTestReturn, useABTest, useABTestManager | unresolved |
| `src/hooks/use-analysis-notifications.ts` | Static module scan, 1 local imports, exports useAnalysisNotifications | unresolved |
| `src/hooks/use-api.ts` | Static module scan, 4 local imports, exports RequestState, UseApiOptions, UseApiResult, useApi, useApiGet | unresolved |
| `src/hooks/use-cached-data.ts` | Static module scan, 0 local imports, exports CachedResponse, useCachedData, useCachedOpportunities, useCachedMatches, useUsageStats | unresolved |
| `src/hooks/use-certifications.ts` | Static module scan, 3 local imports, exports useCertifications, useCertificationFilters | unresolved |
| `src/hooks/use-circuit-breaker.ts` | Static module scan, 1 local imports, exports CircuitBreakerState, CircuitBreakerConfig, CircuitBreakerStats, useCircuitBreaker, useCircuitBreakerStats | unresolved |
| `src/hooks/use-clock.ts` | Static module scan, 0 local imports, exports useClock | reachable |
| `src/hooks/use-conversation-history.ts` | Static module scan, 0 local imports, exports useConversationHistory | unresolved |
| `src/hooks/use-debounce.ts` | Static module scan, 0 local imports, exports useDebounce | unresolved |
| `src/hooks/use-document-file.ts` | Static module scan, 0 local imports, exports useDocumentFile | reachable |
| `src/hooks/use-enhanced-cache.ts` | Static module scan, 5 local imports, exports useEnhancedCache, useSimpleCache, useTaggedCache, useCacheHealth | unresolved |
| `src/hooks/use-error-handler.ts` | Static module scan, 1 local imports, exports ErrorSeverity, ErrorCategory, EnhancedError, useErrorHandler, useThrowError | unresolved |
| `src/hooks/use-is-touch-device.ts` | Static module scan, 0 local imports, exports useIsTouchDevice | unresolved |
| `src/hooks/use-mobile.ts` | Static module scan, 0 local imports, exports useMobile | unresolved |
| `src/hooks/use-mounted.ts` | Static module scan, 0 local imports, exports useMounted | reachable |
| `src/hooks/use-network-status.ts` | Static module scan, 1 local imports, exports ConnectionType, NetworkQuality, NetworkStatus, useNetworkStatus, useIsOnline | unresolved |
| `src/hooks/use-notification-stream.ts` | Static module scan, 0 local imports, exports useNotificationStream | reachable |
| `src/hooks/use-object-url.ts` | Static module scan, 0 local imports, exports useObjectURL | unresolved |
| `src/hooks/use-saved-searches-prefetch.ts` | Static module scan, 3 local imports, exports useSavedSearchesPrefetch | unresolved |
| `src/hooks/use-search-shortcut.ts` | Static module scan, 0 local imports, exports useSearchShortcut | reachable |
| `src/hooks/use-toast.ts` | Static module scan, 1 local imports, exports reducer | reachable |
| `src/hooks/use-tree-state.ts` | Static module scan, 2 local imports, exports useTreeState | unresolved |
| `src/hooks/use-upload-file.ts` | Static module scan, 1 local imports, exports UploadedFile, useUploadFile, { uploadFiles, useUploadThing }, getErrorMessage, showErrorToast | unresolved |
| `src/hooks/use-usage-check.ts` | Static module scan, 1 local imports, exports useUsageCheck, useMatchScoreUsage, useAIQueryUsage | unresolved |
| `src/hooks/use-window-size.ts` | Static module scan, 0 local imports, exports useWindowSize | unresolved |
| `src/hooks/useBreadcrumbs.ts` | Static module scan, 0 local imports, exports BreadcrumbItem, useBreadcrumbs, useProfileBreadcrumbs | unresolved |
| `src/hooks/useCSRF.ts` | Static module scan, 0 local imports, exports UseCSRFReturn, useCSRF, createCSRFProtectedFetch, useCSRFForm | reachable |
| `src/hooks/useDebounce.ts` | Static module scan, 0 local imports, exports useDebounce | reachable |
| `src/hooks/usePricingPlans.ts` | Static module scan, 0 local imports, exports PricingPlan, UsePricingPlansOptions, UsePricingPlansReturn, usePricingPlans, usePricingPlan | reachable |
| `src/hooks/useRealtimeSubscription.ts` | Static module scan, 1 local imports, exports useRealtimeSubscription | reachable |
| `src/hooks/useRealtimeValidation.ts` | Static module scan, 2 local imports, exports useRealtimeValidation, useFieldValidation, createValidationHandlers | unresolved |
| `src/hooks/useZodForm.ts` | Static module scan, 0 local imports, exports useZodForm, getFormFieldState, validateField | unresolved |
| `src/index.ts` | Static module scan, 1 local imports | unresolved |
| `src/lib/__tests__/performance-test.cjs` | Static module scan, 0 local imports | unresolved |
| `src/lib/account-deletion.ts` | Static module scan, 4 local imports, exports AccountDeletionRequest, DeletionResult, AccountDeletionService, accountDeletionService | reachable |
| `src/lib/actions/contracts.ts` | Static module scan, 1 local imports, exports views, ActionView, day, dayKey, dayOffset | reachable |
| `src/lib/actions/service.ts` | Static module scan, 8 local imports, exports ActionError, listActions, changeAction | reachable |
| `src/lib/actions/sources.ts` | Static module scan, 7 local imports, exports actionReminderId, Candidate, readActionSources | reachable |
| `src/lib/ai/__tests__/ai-service-manager.test.ts` | Static module scan, 13 local imports | unresolved |
| `src/lib/ai/__tests__/contract-validation.test.ts` | Static module scan, 2 local imports | unresolved |
| `src/lib/ai/__tests__/setup.ts` | Static module scan, 0 local imports | unresolved |
| `src/lib/ai/__tests__/shared/contract-tests.ts` | Static module scan, 3 local imports, exports runAdapterContractTests, runPerformanceContractTests, runIntegrationContractTests | unresolved |
| `src/lib/ai/__tests__/shared/sdk-contracts.ts` | Static module scan, 3 local imports, exports sdkAdapterContracts | unresolved |
| `src/lib/ai/__tests__/shared/test-utilities.ts` | Static module scan, 1 local imports, exports TestFixtures, MockAdapterFactory, MockStreamFactory, MockAPIResponseFactory, TestAssertions | unresolved |
| `src/lib/ai/ab-testing/ab-test-manager.ts` | Static module scan, 3 local imports, exports ABTestVariant, ABTestConfig, ABTestMetrics, ABTestResult, ABTestManager | reachable |
| `src/lib/ai/admin/provider-management.ts` | Static module scan, 0 local imports, exports ProviderPriority, FallbackStrategy, ProviderConfiguration, OrganizationProviderSettings, ProviderManager | unresolved |
| `src/lib/ai/ai-service-manager.ts` | Static module scan, 27 local imports, exports AIServiceConfig, AIMetrics, AIServiceManager | reachable |
| `src/lib/ai/analytics/ab-testing-service.ts` | Static module scan, 1 local imports, exports ABTestConfig, ABTestVariant, ABTestResult, ABTestAnalysis, ABTestSegment | unresolved |
| `src/lib/ai/analytics/ai-analytics-service.ts` | Static module scan, 1 local imports, exports AIMetricData, AnalyticsQuery, ProviderPerformanceMetrics, CostAnalysis, RoutingAnalysis | reachable |
| `src/lib/ai/analytics/alerting-service.ts` | Static module scan, 3 local imports, exports AlertRule, AlertCondition, AlertAction, Alert, AlertDashboard | unresolved |
| `src/lib/ai/analytics/analytics-integration.ts` | Static module scan, 6 local imports, exports AnalyticsIntegration, analyticsIntegration | unresolved |
| `src/lib/ai/analytics/cost-optimization-service.ts` | Static module scan, 2 local imports, exports CostOptimizationRecommendation, CostOptimizationReport, OptimizationRule, CostOptimizationService, costOptimizationService | unresolved |
| `src/lib/ai/analytics/provider-status-service.ts` | Static module scan, 0 local imports, exports ProviderHealthCheck, CircuitBreakerConfig, ProviderStatusUpdate, ProviderStatusService, providerStatusService | reachable |
| `src/lib/ai/assistant/orchestrator.ts` | Static module scan, 2 local imports, exports AssistantOrchestratorInput, AssistantOrchestratorResult, LifeAssistantOrchestrator | reachable |
| `src/lib/ai/assistant/tools.ts` | Static module scan, 3 local imports, exports AssistantSecurityContext, FORBIDDEN_OPERATIONS, checkForbiddenOperation, searchDocumentsSchema, searchRecordsSchema | reachable |
| `src/lib/ai/assistant/types.ts` | Static module scan, 0 local imports, exports RecordType, DocumentCitation, RecordCitation, Citation, ToolActivity | reachable |
| `src/lib/ai/circuit-breaker/circuit-breaker.ts` | Static module scan, 1 local imports, exports CircuitState, CircuitBreakerConfig, CircuitBreakerMetrics, AICircuitBreaker, CircuitBreakerManager | reachable |
| `src/lib/ai/circuit-breaker/index.ts` | Static module scan, 1 local imports | reachable |
| `src/lib/ai/config/ai-config.ts` | Static module scan, 2 local imports, exports AIServiceConfiguration, ProviderConfiguration, TaskRoutingConfiguration, DEFAULT_AI_CONFIG, DEFAULT_TASK_ROUTING | reachable |
| `src/lib/ai/config/feature-flags.ts` | Static module scan, 2 local imports, exports AIFeatureFlags, aiFeatureFlagsSchema, FeatureFlagConfig, AIFeatureFlagManager, GlobalFeatureFlagManager | reachable |
| `src/lib/ai/config/index.ts` | Static module scan, 2 local imports | reachable |
| `src/lib/ai/config/model-registry.ts` | Static module scan, 1 local imports, exports ModelConfiguration, MODEL_CONFIGURATIONS, UNIFIED_MODEL_MAPPINGS, ModelRegistry | reachable |
| `src/lib/ai/document-chat-context.ts` | Static module scan, 1 local imports, exports ChatDocument, DocumentExcerpt, verifiedDocumentExcerpts, untrustedDocumentData, documentChatInstructions | reachable |
| `src/lib/ai/document-processing-result.ts` | Static module scan, 1 local imports, exports AIProcessingData | reachable |
| `src/lib/ai/document-processor.ts` | Static module scan, 11 local imports, exports DocumentProcessor, documentProcessor | reachable |
| `src/lib/ai/document-scoring.ts` | Static module scan, 1 local imports, exports DocumentScoringOptions, DocumentScoringInput, DocumentScoringService | reachable |
| `src/lib/ai/examples/file-upload-usage.ts` | Static module scan, 2 local imports, exports analyzeUploadedImage, analyzeUploadedPDF, analyzeMultipleFiles, estimateFileProcessingCost, batchProcessFiles | unresolved |
| `src/lib/ai/examples/vision-usage.ts` | Static module scan, 2 local imports, exports analyzeContractDocument, analyzeSiteSurvey, compareProgressImages, analyzeUploadedImage, estimateVisionCosts | unresolved |
| `src/lib/ai/fallback-models.ts` | Static module scan, 0 local imports, exports FallbackTextModel, DEFAULT_TEXT_MODEL, getFallbackTextModels | reachable |
| `src/lib/ai/fallback/fallback-strategy.ts` | Static module scan, 5 local imports, exports FallbackAttempt, FallbackResult, FallbackConfig, AIFallbackStrategy | reachable |
| `src/lib/ai/fallback/index.ts` | Static module scan, 1 local imports | reachable |
| `src/lib/ai/index.ts` | Static module scan, 13 local imports | reachable |
| `src/lib/ai/intelligence/approval-service.ts` | Static module scan, 2 local imports, exports mapClassificationToDocumentType, mapClassificationToLifeCategory, saveDocumentIntelligence, approveDocumentIntelligence, rejectDocumentIntelligence | reachable |
| `src/lib/ai/intelligence/extractor.ts` | Static module scan, 3 local imports, exports extractDocumentIntelligence | reachable |
| `src/lib/ai/intelligence/types.ts` | Static module scan, 0 local imports, exports DocumentClassificationEnum, DocumentClassification, ExtractedField, ExtractedIntelligenceSchema, ExtractedIntelligence | reachable |
| `src/lib/ai/interfaces/ai-service.ts` | Static module scan, 1 local imports, exports AIService, AIProviderAdapter | unresolved |
| `src/lib/ai/interfaces/base-adapter.ts` | Static module scan, 2 local imports, exports AIProviderAdapter | reachable |
| `src/lib/ai/interfaces/errors.ts` | Static module scan, 0 local imports, exports AIServiceError, ProviderUnavailableError, RateLimitError, InvalidRequestError, ValidationError | reachable |
| `src/lib/ai/interfaces/imagerouter-types.ts` | Static module scan, 0 local imports, exports ImageRouterConfig, ImageGenerationRequest, ImageGenerationResponse, VideoGenerationRequest, VideoGenerationResponse | reachable |
| `src/lib/ai/interfaces/index.ts` | Static module scan, 7 local imports, exports AIServiceProvider | reachable |
| `src/lib/ai/interfaces/service-contracts.ts` | Static module scan, 1 local imports, exports ModelTier, EmbeddingModel, Message, ToolCall, Tool | reachable |
| `src/lib/ai/interfaces/types.ts` | Static module scan, 2 local imports, exports Complexity, TaskType, ImageAttachment, FileAttachment, MessageAttachment | reachable |
| `src/lib/ai/middleware/built-in.ts` | Static module scan, 1 local imports, exports LoggingMiddleware, CostControlMiddleware, CachingMiddleware, RateLimitingMiddleware, MonitoringMiddleware | reachable |
| `src/lib/ai/middleware/index.ts` | Static module scan, 0 local imports, exports Middleware, RequestContext, ResponseContext, MiddlewareManager | reachable |
| `src/lib/ai/models.ts` | Static module scan, 0 local imports, exports myProvider, openaiProvider, anthropicProvider, googleProvider, modelConfig | reachable |
| `src/lib/ai/monitoring/__tests__/openrouter-metrics-collector.test.ts` | Static module scan, 2 local imports | unresolved |
| `src/lib/ai/monitoring/ai-metrics-integration.ts` | Static module scan, 3 local imports, exports AIUsageMetrics, AIProviderMetrics, AISystemHealth, AIMetricsIntegration | reachable |
| `src/lib/ai/monitoring/index.ts` | Static module scan, 2 local imports | reachable |
| `src/lib/ai/monitoring/openrouter-metrics-collector.ts` | Static module scan, 3 local imports, exports OpenRouterGenerationStats, OpenRouterMetrics, OpenRouterMetricsCollector | reachable |
| `src/lib/ai/monitoring/performance-monitor.ts` | Static module scan, 1 local imports, exports PerformanceMetrics, AggregatedMetrics, AlertRule, Alert, PerformanceMonitor | unresolved |
| `src/lib/ai/openrouter-mapping.json` | Text indexed, 764 lines | reachable |
| `src/lib/ai/prompts/document-prompts.ts` | Static module scan, 1 local imports, exports DocumentPromptLibrary | reachable |
| `src/lib/ai/prompts/index.ts` | Static module scan, 4 local imports | unresolved |
| `src/lib/ai/prompts/prompt-library.ts` | Static module scan, 3 local imports, exports PromptLibrary, promptLibrary, extractFullText, createExecutiveSummary, analyzeRFPRequirements | unresolved |
| `src/lib/ai/prompts/templates/document-processing.ts` | Static module scan, 1 local imports, exports DOCUMENT_PROCESSING_TEMPLATES | unresolved |
| `src/lib/ai/prompts/types.ts` | Static module scan, 0 local imports, exports PromptCategory, PromptOperation, PromptComplexity, ModelTier, PromptTemplate | unresolved |
| `src/lib/ai/providers/__tests__/anthropic-adapter.test.ts` | Static module scan, 2 local imports | unresolved |
| `src/lib/ai/providers/__tests__/anthropic-models-api.test.ts` | Static module scan, 2 local imports | unresolved |
| `src/lib/ai/providers/__tests__/openai-adapter.test.ts` | Static module scan, 2 local imports | unresolved |
| `src/lib/ai/providers/__tests__/smart-openrouter-adapter.test.ts` | Static module scan, 4 local imports | unresolved |
| `src/lib/ai/providers/__tests__/task-routing-translator.test.ts` | Static module scan, 3 local imports | unresolved |
| `src/lib/ai/providers/anthropic-adapter.ts` | Static module scan, 9 local imports, exports AnthropicConfig, AnthropicAdapter | reachable |
| `src/lib/ai/providers/clean-openrouter-adapter.ts` | Static module scan, 14 local imports, exports OpenRouterConfig, OpenRouterRequest, OpenRouterResponse, OpenRouterModel, OpenRouterModelsResponse | reachable |
| `src/lib/ai/providers/demo-adapter.ts` | Static module scan, 1 local imports, exports DemoConfig, DemoAdapter | reachable |
| `src/lib/ai/providers/factory.ts` | Static module scan, 4 local imports, exports AI_PROVIDERS, AIProviderConfig, createAIProvider | unresolved |
| `src/lib/ai/providers/google-adapter.ts` | Static module scan, 2 local imports, exports GoogleConfig, GoogleAdapter | reachable |
| `src/lib/ai/providers/imagerouter-adapter.ts` | Static module scan, 11 local imports, exports ImageRouterAdapter | reachable |
| `src/lib/ai/providers/imagerouter-cache.ts` | Static module scan, 4 local imports, exports CacheConfig, CacheEntry, CacheAnalytics, SimilaritySearchResult, ImageRouterCache | reachable |
| `src/lib/ai/providers/imagerouter-catalog.ts` | Static module scan, 1 local imports, exports parseImageRouterCatalog | reachable |
| `src/lib/ai/providers/imagerouter-error-handler.ts` | Static module scan, 2 local imports, exports ErrorCategory, RecoveryStrategy, ErrorContext, ErrorInfo, RecoveryResult | reachable |
| `src/lib/ai/providers/imagerouter-metrics.ts` | Static module scan, 3 local imports, exports MetricsConfig, AggregatedMetrics, ErrorPattern, OptimizationRecommendation, PerformanceImprovement | reachable |
| `src/lib/ai/providers/imagerouter-optimizer.ts` | Static module scan, 4 local imports, exports OptimizationConfig, ModelScore, OptimizationResult, RequestBatch, CacheEntry | reachable |
| `src/lib/ai/providers/index.ts` | Static module scan, 5 local imports | unresolved |
| `src/lib/ai/providers/knowledge-base.code-workspace` | Inventory only | — |
| `src/lib/ai/providers/openai-adapter.ts` | Static module scan, 10 local imports, exports OpenAIConfig, OpenAIAdapter | reachable |
| `src/lib/ai/providers/smart-openrouter-adapter.ts` | Static module scan, 2 local imports | reachable |
| `src/lib/ai/providers/vercel-ai-adapter.ts` | Static module scan, 5 local imports, exports VercelAIConfig, VercelAIAdapter | reachable |
| `src/lib/ai/registry/index.ts` | Static module scan, 1 local imports | reachable |
| `src/lib/ai/registry/provider-registry.ts` | Static module scan, 2 local imports, exports ProviderConfig, RegisteredProvider, AIProviderRegistry | reachable |
| `src/lib/ai/routing/README.md` | Text indexed, 179 lines | — |
| `src/lib/ai/routing/hybrid-router.ts` | Static module scan, 5 local imports, exports AIFeatureFlags, PerformanceMetrics, RoutingContext, DecisionMatrix, IntelligentRoutingDecision | unresolved |
| `src/lib/ai/routing/index.ts` | Static module scan, 1 local imports | reachable |
| `src/lib/ai/routing/request-router.ts` | Static module scan, 3 local imports, exports ProviderSelectionCriteria, ProviderEvaluation, RoutingDecision, AIRequestRouter | reachable |
| `src/lib/ai/sdk-request.ts` | Static module scan, 2 local imports, exports sdkRequestOptions | reachable |
| `src/lib/ai/sdk-stream.ts` | Static module scan, 2 local imports, exports consumeSDKStream | reachable |
| `src/lib/ai/services/__tests__/pinecone-namespace-manager.test.ts` | Static module scan, 2 local imports | unresolved |
| `src/lib/ai/services/base-analyzer.ts` | Static module scan, 1 local imports, exports BaseAnalyzer | reachable |
| `src/lib/ai/services/content-integrator.ts` | Static module scan, 1 local imports, exports ContentIntegrator, contentIntegrator | reachable |
| `src/lib/ai/services/contract-analyzer.ts` | Static module scan, 2 local imports, exports ContractAnalyzer, contractAnalyzer | reachable |
| `src/lib/ai/services/cost-optimization.ts` | Static module scan, 1 local imports, exports CostOptimizationService | reachable |
| `src/lib/ai/services/document-chunker.ts` | Static module scan, 0 local imports, exports ChunkingConfigSchema, ChunkingConfig, DocumentChunk, ChunkingResult, DocumentChunker | reachable |
| `src/lib/ai/services/document-content-analyzer.ts` | Static module scan, 4 local imports, exports DocumentContentAnalyzer, documentContentAnalyzer | reachable |
| `src/lib/ai/services/document-embedding-processor.ts` | Static module scan, 7 local imports, exports ProcessingOptions, ProcessingResult, DocumentEmbeddingProcessor, defaultEmbeddingProcessor | reachable |
| `src/lib/ai/services/document-metadata-analyzer.ts` | Static module scan, 3 local imports, exports DocumentMetadataAnalyzer, documentMetadataAnalyzer | reachable |
| `src/lib/ai/services/document-sections-analyzer.ts` | Static module scan, 3 local imports, exports DocumentSectionsAnalyzer, documentSectionsAnalyzer | reachable |
| `src/lib/ai/services/document-security-analyzer.ts` | Static module scan, 3 local imports, exports DocumentSecurityAnalyzer, documentSecurityAnalyzer | reachable |
| `src/lib/ai/services/embedding-document.ts` | Static module scan, 0 local imports, exports EmbeddingDocument | reachable |
| `src/lib/ai/services/embedding-service.ts` | Static module scan, 8 local imports, exports EmbeddingConfig, PineconeMetadata, EmbeddingService, defaultEmbeddingService | reachable |
| `src/lib/ai/services/entity-extractor.ts` | Static module scan, 2 local imports, exports EntityExtractor, entityExtractor | reachable |
| `src/lib/ai/services/example.json` | Text indexed, 142 lines | — |
| `src/lib/ai/services/hybrid-search.ts` | Static module scan, 2 local imports, exports HybridSearchOptions, KeywordSearchResult, HybridSearchResult, HybridSearchService, defaultHybridSearchService | reachable |
| `src/lib/ai/services/image-extractor.ts` | Static module scan, 2 local imports, exports ImageExtractor, imageExtractor | unresolved |
| `src/lib/ai/services/pgvector-search.ts` | Static module scan, 5 local imports, exports PgVectorMetadata, PgVectorSearchService, defaultPgVectorSearch | reachable |
| `src/lib/ai/services/pinecone-client.ts` | Static module scan, 0 local imports, exports getPinecone | reachable |
| `src/lib/ai/services/pinecone-namespace-manager.ts` | Static module scan, 2 local imports, exports NamespaceInfo, NamespaceValidationResult, PineconeNamespaceManager, defaultNamespaceManager | reachable |
| `src/lib/ai/services/simple-ai-client.ts` | Static module scan, 0 local imports, exports SimpleAIRequest, SimpleAIResponse, SimpleAIClient, simpleAIClient | reachable |
| `src/lib/ai/services/vector-index-manager.ts` | Static module scan, 3 local imports, exports IndexStats, CleanupResult, OptimizationResult, VectorIndexManager, defaultVectorIndexManager | reachable |
| `src/lib/ai/services/vector-search-cache.ts` | Static module scan, 1 local imports, exports VectorSearchCache, defaultVectorSearchCache | reachable |
| `src/lib/ai/services/vector-search.ts` | Static module scan, 8 local imports, exports SearchFilters, SearchResult, SearchOptions, VectorSearchService, defaultVectorSearch | reachable |
| `src/lib/ai/sse-reader.ts` | Static module scan, 0 local imports, exports readSSEData | reachable |
| `src/lib/ai/usage.ts` | Static module scan, 0 local imports, exports completionUsage, metricTokens | reachable |
| `src/lib/ai/utils/ai-request-executor.ts` | Static module scan, 1 local imports, exports AIRequestExecutor, aiRequestExecutor | unresolved |
| `src/lib/ai/utils/response-validators.ts` | Static module scan, 1 local imports, exports ResponseValidators | reachable |
| `src/lib/api-auth-middleware.ts` | Static module scan, 2 local imports, exports AuthContext, AuthResult, authenticateRequest, hasPermission, withAuth | unresolved |
| `src/lib/api-client.ts` | Static module scan, 2 local imports, exports ApiClientOptions, ApiRequestOptions, ApiResponse, ApiClient, apiClient | unresolved |
| `src/lib/api-docs-generator.ts` | Static module scan, 1 local imports, exports ApiDocsGenerator, generateApiDocumentation | unresolved |
| `src/lib/api-errors.ts` | Static module scan, 1 local imports, exports ApiErrorResponse, ApiError, ValidationError, AuthenticationError, AuthorizationError | reachable |
| `src/lib/api-keys.ts` | Static module scan, 2 local imports, exports APIKeyScope, APIKeyData, CreateAPIKeyRequest, CreateAPIKeyResponse, ValidateAPIKeyResult | reachable |
| `src/lib/api-tracking.ts` | Static module scan, 1 local imports, exports ApiTrackingData, trackApiRequest, extractTrackingData, withApiTracking, logApiCall | unresolved |
| `src/lib/api-validation.ts` | Static module scan, 0 local imports, exports validateRequest | reachable |
| `src/lib/audit/audit-logger.ts` | Static module scan, 1 local imports, exports AuditLogger, auditLogger | unresolved |
| `src/lib/audit/compliance-report.ts` | Static module scan, 0 local imports, exports ComplianceReport, ComplianceReportGenerator | reachable |
| `src/lib/audit/crud-audit-logger.ts` | Static module scan, 0 local imports, exports crudAuditLogger | reachable |
| `src/lib/audit/crud-decorators.ts` | Static module scan, 2 local imports, exports auditProfileOperation, auditBillingOperation, auditDocumentOperation, auditAPIKeyOperation, auditOpportunityOperation | unresolved |
| `src/lib/audit/data-masking.ts` | Static module scan, 0 local imports, exports maskSensitiveData, isSensitiveField, autoMaskSensitiveData, getMaskedDifferences | unresolved |
| `src/lib/audit/decorators.ts` | Static module scan, 1 local imports, exports AuditLog, AuditUserAction, AuditDataAccess, AuditSecurityEvent, AuditCriticalOperation | unresolved |
| `src/lib/audit/examples.ts` | Static module scan, 2 local imports, exports OpportunityService, AuthService, ProfileService, BillingService, handleAPIRequest | unresolved |
| `src/lib/audit/hooks.ts` | Static module scan, 1 local imports, exports useAuditLog, usePageViewTracking, useFormAudit, useErrorBoundaryAudit | unresolved |
| `src/lib/audit/index.ts` | Static module scan, 5 local imports | unresolved |
| `src/lib/audit/integration-examples.ts` | Static module scan, 3 local imports, exports OpportunityManagementService, MatchScoreService, AuthenticationService, BillingService, OpportunityListComponent | unresolved |
| `src/lib/audit/middleware.ts` | Static module scan, 0 local imports, exports getClientIP | reachable |
| `src/lib/audit/query-service.ts` | Static module scan, 1 local imports, exports resolveAuditScope, AuditQueryService | reachable |
| `src/lib/audit/security-monitor.ts` | Static module scan, 2 local imports, exports SecurityMonitorEventInput, SecurityMonitor | reachable |
| `src/lib/auth-utils.ts` | Static module scan, 0 local imports, exports AuthProps, useAuthState, triggerClerkAuth | unresolved |
| `src/lib/auth.ts` | Static module scan, 2 local imports, exports getCurrentUser | reachable |
| `src/lib/auth/admin-auth.ts` | Static module scan, 2 local imports, exports isAdmin, verifyAdminAccess | reachable |
| `src/lib/auth/get-organization-id.ts` | Static module scan, 1 local imports, exports getOrganizationId | unresolved |
| `src/lib/auth/provision-user.ts` | Static module scan, 1 local imports, exports ProvisionUserInput, provisionUser | reachable |
| `src/lib/billing/invoice-subscription.ts` | Static module scan, 0 local imports, exports getInvoiceSubscriptionId | reachable |
| `src/lib/billing/subscription-period.ts` | Static module scan, 0 local imports, exports getSubscriptionPeriod | reachable |
| `src/lib/billing/usage-guard.ts` | Static module scan, 1 local imports, exports guardUsage | reachable |
| `src/lib/billing/webhook-lease.ts` | Static module scan, 0 local imports, exports WebhookLeaseResult, claimWebhook | reachable |
| `src/lib/cache.ts` | Static module scan, 2 local imports, exports WithCacheOptions, cacheManager | reachable |
| `src/lib/cache/config.ts` | Static module scan, 0 local imports, exports CACHE_TTL, cacheConfig | reachable |
| `src/lib/cache/enhanced-cache-manager.ts` | Static module scan, 1 local imports, exports EnhancedCacheOptions, EnhancedCacheResult, enhancedCacheManager | unresolved |
| `src/lib/cache/index.ts` | Static module scan, 2 local imports, exports CacheOptions, CacheResult, cacheManager | unresolved |
| `src/lib/cache/invalidation.ts` | Static module scan, 1 local imports, exports cacheInvalidator | reachable |
| `src/lib/cache/redis.ts` | Static module scan, 1 local imports, exports cacheService | reachable |
| `src/lib/cache/usage-tracker.ts` | Static module scan, 0 local imports, exports usageTracker | reachable |
| `src/lib/chat/conversation-schema.ts` | Static module scan, 0 local imports, exports conversationSchema | reachable |
| `src/lib/client/api-key-manager.ts` | Static module scan, 0 local imports, exports UserApiKeys, getUserApiKeys, saveUserApiKeys, clearUserApiKeys, hasRequiredKeysForAnalysis | unresolved |
| `src/lib/competencies-search.ts` | Static module scan, 1 local imports, exports SearchResult, SearchCompetenciesOptions, searchCompetencies, getPopularCompetencies, getSearchSuggestions | unresolved |
| `src/lib/competencies-utils.ts` | Static module scan, 1 local imports, exports Competency, CompetencyCategory, CompetenciesHierarchy, parseCompetenciesData, getAllCompetencies | unresolved |
| `src/lib/config/database-config.ts` | Static module scan, 0 local imports, exports DatabaseConfig, dbConfig, getOrgConfig, updateOrgConfig | reachable |
| `src/lib/config/default-plans.ts` | Static module scan, 0 local imports, exports DEFAULT_PLANS, DefaultPlanType | unresolved |
| `src/lib/config/env-client.ts` | Static module scan, 0 local imports, exports clientEnv, ClientEnv, isProduction, isDevelopment, isTest | unresolved |
| `src/lib/config/env.ts` | Static module scan, 0 local imports, exports app, auth, ai, imageRouter, stripe | reachable |
| `src/lib/config/error-config-persistence.ts` | Static module scan, 1 local imports, exports EnvVarOverrides, getCurrentEnvVarOverrides, updateEnvVars, removeEnvVarOverrides, resetToEnvDefaults | reachable |
| `src/lib/config/error-config.ts` | Static module scan, 0 local imports, exports ErrorConfig, getErrorConfig, validateConfig | reachable |
| `src/lib/config/index.ts` | Static module scan, 5 local imports, exports ConfigManager, configManager, getRateLimitConfig, getCacheConfig, getBillingConfig | unresolved |
| `src/lib/config/pricing.ts` | Static module scan, 1 local imports, exports PricingPlan, PricingPlans, PLANS, PricingUtils, { STARTER, PROFESSIONAL, ENTERPRISE } | unresolved |
| `src/lib/constants.ts` | Static module scan, 0 local imports, exports ALLOWED_FILE_TYPES, MAX_FILE_SIZE, UI_CONSTANTS, TREE_OPERATIONS, DOCUMENT_TYPES | reachable |
| `src/lib/csrf.ts` | Static module scan, 0 local imports, exports generateCSRFToken, setCSRFCookie, validateCSRFInAPIRoute | reachable |
| `src/lib/dashboard/navigation.ts` | Static module scan, 1 local imports, exports readVaultTotals, storageMetrics, readUpcomingReminders, upcomingActivity | reachable |
| `src/lib/data-providers/base-provider.ts` | Static module scan, 0 local imports, exports BaseProviderConfigSchema, BaseProviderConfig, StandardOpportunitySchema, StandardOpportunity, SyncResult | unresolved |
| `src/lib/data-providers/provider-config.ts` | Static module scan, 3 local imports, exports DEFAULT_PROVIDER_CONFIGS, ProviderSelectionStrategy, selectOptimalProviders, validateProviderConfiguration, optimizeProviderConfiguration | unresolved |
| `src/lib/data-providers/provider-metadata.ts` | Static module scan, 1 local imports, exports SAM_GOV_PROVIDER, SAM_GOV_NOTICE_TYPES, SAM_GOV_SET_ASIDE_TYPES, GRANTS_GOV_PROVIDER, GRANTS_GOV_OPPORTUNITY_CATEGORIES | unresolved |
| `src/lib/database-rate-limit.ts` | Static module scan, 1 local imports, exports incrementDatabaseRateLimit | unresolved |
| `src/lib/db.ts` | Static module scan, 0 local imports, exports prisma, db | reachable |
| `src/lib/db/tenant-context.ts` | Static module scan, 0 local imports, exports TenantContext, createTenantContext | reachable |
| `src/lib/document-analysis.ts` | Static module scan, 0 local imports, exports TriggerDocumentAnalysisOptions, DocumentAnalysisActionResult, canAnalyzeDocument, canCancelProcessing, triggerDocumentAnalysis | unresolved |
| `src/lib/documents/compare-text.ts` | Static module scan, 0 local imports, exports SourcePage, Evidence, Difference, compareText | reachable |
| `src/lib/documents/comparisons.ts` | Static module scan, 5 local imports, exports comparisonId, comparisonPair, ComparisonError, comparisonOptions, compareDocuments | reachable |
| `src/lib/documents/document-creator.ts` | Static module scan, 1 local imports, exports DocumentTemplateDefinition, CreateDocumentOptions, DocumentCreatorService | reachable |
| `src/lib/documents/document-response.ts` | Static module scan, 1 local imports, exports serializeDocument | reachable |
| `src/lib/documents/file-processor.ts` | Static module scan, 5 local imports, exports DocumentFileProcessorOptions, DocumentFileProcessor | unresolved |
| `src/lib/documents/policy-terms.ts` | Static module scan, 1 local imports, exports policyTerms, samePolicy, policyComparisonHref | reachable |
| `src/lib/documents/policy-versions.ts` | Static module scan, 2 local imports, exports activeEvidence, policyVersions, policyVehicle | reachable |
| `src/lib/documents/processing-state.ts` | Static module scan, 2 local imports, exports ProcessingStatusValue, ProcessingEventRecord, ProcessingSnapshot, ProcessingConflictError, jsonObject | reachable |
| `src/lib/documents/recorded-terms.ts` | Static module scan, 0 local imports, exports expiryDateTerms, recordedField, isCalendarDate, recordedDate | reachable |
| `src/lib/documents/recorded-text.ts` | Static module scan, 1 local imports, exports readRecordedText | reachable |
| `src/lib/documents/revisions.ts` | Static module scan, 1 local imports, exports DocumentRevisionError, updateDocumentRevisions | reachable |
| `src/lib/documents/section-edits.ts` | Static module scan, 1 local imports, exports applySectionEdits | unresolved |
| `src/lib/documents/source-evidence.ts` | Static module scan, 0 local imports, exports findSourceExcerpt | reachable |
| `src/lib/documents/update-schema.ts` | Static module scan, 1 local imports, exports DocumentUpdateSchema, DocumentUpdateInput | reachable |
| `src/lib/encryption.ts` | Static module scan, 0 local imports, exports isEncrypted, encrypt, decrypt, encryptSettings, decryptSettings | reachable |
| `src/lib/errors/README.md` | Text indexed, 440 lines | — |
| `src/lib/errors/error-registry.ts` | Static module scan, 1 local imports, exports ErrorAnalytics, getErrorRegistry, getErrorAnalytics | unresolved |
| `src/lib/errors/error-router.ts` | Static module scan, 0 local imports, exports getErrorRouter | unresolved |
| `src/lib/errors/index.ts` | Static module scan, 9 local imports, exports initializeUnifiedErrorHandling, quickReportError, createScopedErrorReporter, ErrorUtils, useUnifiedErrorHandling | unresolved |
| `src/lib/errors/integration-adapter.ts` | Static module scan, 5 local imports, exports initializeErrorHandlers, createLegacyErrorWrapper | unresolved |
| `src/lib/errors/normalize-error.ts` | Static module scan, 0 local imports, exports normalizeError | reachable |
| `src/lib/evidence-packs/contracts.ts` | Static module scan, 0 local imports, exports claimKinds, claimLabels, purposes, purposeLabels, Purpose | reachable |
| `src/lib/evidence-packs/export.ts` | Static module scan, 6 local imports, exports exportEvidence | reachable |
| `src/lib/evidence-packs/redaction.ts` | Static module scan, 0 local imports, exports textHash, literalPattern, EvidenceError, applyRedactions, redactionPreview | reachable |
| `src/lib/evidence-packs/service.ts` | Static module scan, 6 local imports, exports active, collectionKey, selectedDocument, requirePack, requireSourceText | reachable |
| `src/lib/exif-utils.ts` | Static module scan, 0 local imports, exports ExifData, EditableExifData, extractExifData, getEditableMetadata, createFileWithUpdatedMetadata | unresolved |
| `src/lib/file-processing/BROWSER_INTEGRATION_COMPLETE.md` | Text indexed, 175 lines | — |
| `src/lib/file-processing/CHAT_INTEGRATION_PLAN.md` | Text indexed, 313 lines | — |
| `src/lib/file-processing/HYBRID_PROCESSING_COMPLETE.md` | Text indexed, 191 lines | — |
| `src/lib/file-processing/INTEGRATION_COMPLETE.md` | Text indexed, 227 lines | — |
| `src/lib/file-processing/README.md` | Text indexed, 354 lines | — |
| `src/lib/file-processing/TEST_VERIFICATION.md` | Text indexed, 131 lines | — |
| `src/lib/file-processing/__tests__/file-processing.test.ts` | Static module scan, 2 local imports | unresolved |
| `src/lib/file-processing/__tests__/integration-example.ts` | Static module scan, 2 local imports | unresolved |
| `src/lib/file-processing/__tests__/run-tests.ts` | Static module scan, 2 local imports | unresolved |
| `src/lib/file-processing/browser-adapter.ts` | Static module scan, 2 local imports, exports BrowserFileProcessor, browserFileProcessor | unresolved |
| `src/lib/file-processing/browser-test.ts` | Static module scan, 1 local imports | unresolved |
| `src/lib/file-processing/browser-utils.ts` | Static module scan, 0 local imports, exports arrayBufferToUint8Array, uint8ArrayToString, stringToUint8Array, BrowserBuffer | unresolved |
| `src/lib/file-processing/file-processing-adapter.ts` | Static module scan, 8 local imports, exports FileProcessingAdapter | unresolved |
| `src/lib/file-processing/hybrid-processor.ts` | Static module scan, 2 local imports, exports hybridFileProcessor | unresolved |
| `src/lib/file-processing/index.ts` | Static module scan, 1 local imports, exports FileProcessingOptions, OcrResultEntry, FileProcessingResult, isLegacyOcrPlaceholder, isLikelyBinaryGarbage | reachable |
| `src/lib/file-processing/jest.config.js` | Static module scan, 0 local imports | unresolved |
| `src/lib/file-processing/pdf-test.ts` | Static module scan, 1 local imports | unresolved |
| `src/lib/file-processing/processors/ai-vision-processor.ts` | Static module scan, 1 local imports, exports AIVisionProcessor | unresolved |
| `src/lib/file-processing/processors/archive-processor.ts` | Static module scan, 1 local imports, exports ArchiveProcessor | unresolved |
| `src/lib/file-processing/processors/docling-processor.ts` | Static module scan, 0 local imports, exports DoclingPageImage, DoclingProcessResult, DoclingProcessor | reachable |
| `src/lib/file-processing/processors/media-processor.ts` | Static module scan, 1 local imports, exports MediaProcessor | unresolved |
| `src/lib/file-processing/processors/ocr-processor.ts` | Static module scan, 1 local imports, exports OCRProcessor | unresolved |
| `src/lib/file-processing/processors/office-processor.ts` | Static module scan, 1 local imports, exports OfficeProcessor | unresolved |
| `src/lib/file-processing/processors/pdf-processor.ts` | Static module scan, 1 local imports, exports PDFProcessor | unresolved |
| `src/lib/file-processing/processors/text-processor.ts` | Static module scan, 1 local imports, exports TextProcessor | unresolved |
| `src/lib/file-processing/types.ts` | Static module scan, 0 local imports, exports SupportedFileType, SupportedFileType, FileProcessingOptions, FileProcessingOptions, FileProcessingResult | unresolved |
| `src/lib/file-processing/utils.ts` | Static module scan, 1 local imports, exports getMimeTypeFromExtension, getExtensionFromMimeType, isSupportedFileType, validateFileBuffer, sanitizeFilename | unresolved |
| `src/lib/file-validation.ts` | Static module scan, 1 local imports, exports FileValidationResult, validateFile, getEffectiveMimeType, createCorrectedFile, isVideoFile | reachable |
| `src/lib/inbox/contracts.ts` | Static module scan, 4 local imports, exports isInboxDocumentId, inboxReview, InboxReview, inboxSuggestions | reachable |
| `src/lib/inbox/service.ts` | Static module scan, 10 local imports, exports inboxEvent, inboxDocumentId, InboxError, inboxScope, sendInboxRun | reachable |
| `src/lib/inngest/client.ts` | Static module scan, 0 local imports, exports inngest | reachable |
| `src/lib/inngest/functions/analyze-document.ts` | Static module scan, 11 local imports, exports analyzeDocument | reachable |
| `src/lib/inngest/functions/cancel-document-processing.ts` | Static module scan, 2 local imports, exports cancelDocumentProcessing | reachable |
| `src/lib/inngest/functions/index.ts` | Static module scan, 9 local imports, exports inngestFunctions | reachable |
| `src/lib/inngest/functions/process-document-basic.ts` | Static module scan, 4 local imports, exports processDocumentBasic | reachable |
| `src/lib/inngest/functions/process-document-full.ts` | Static module scan, 5 local imports, exports processDocumentFull | reachable |
| `src/lib/inngest/functions/process-inbox.ts` | Static module scan, 7 local imports, exports processInbox | reachable |
| `src/lib/inngest/functions/process-reminders.ts` | Static module scan, 2 local imports, exports processScheduledReminders | reachable |
| `src/lib/inngest/functions/scan-insights.ts` | Static module scan, 3 local imports, exports scanWorkspaceInsights | reachable |
| `src/lib/inngest/functions/score-document.ts` | Static module scan, 4 local imports, exports scoreDocument | reachable |
| `src/lib/inngest/functions/vectorize-document.ts` | Static module scan, 4 local imports, exports vectorizeDocument | reachable |
| `src/lib/insights/contracts.ts` | Static module scan, 0 local imports, exports reviewStatuses, ReviewStatus, reviewInsight, ReviewInput, Evidence | reachable |
| `src/lib/insights/detect.ts` | Static module scan, 4 local imports, exports ScanInput, detectInsights | reachable |
| `src/lib/insights/service.ts` | Static module scan, 4 local imports, exports InsightError, registerInsights, readInsightStates, readInsights, setInsightStatus | reachable |
| `src/lib/life-graph/contracts.ts` | Static module scan, 0 local imports, exports graphKinds, referenceKinds, graphLabels, relationTypes, relationLabels | reachable |
| `src/lib/life-graph/entities.ts` | Static module scan, 1 local imports, exports nodeSelect, nodeItem, visibleNode, nodeFor, ensureNode | reachable |
| `src/lib/life-graph/service.ts` | Static module scan, 4 local imports, exports GraphError, searchGraph, readGraph, connectGraphItems, changeGraph | reachable |
| `src/lib/local-storage.ts` | Static module scan, 1 local imports, exports LocalUploadResult, uploadToLocal, readLocalUploadWithFallback, removeWorkspaceLocalUpload | reachable |
| `src/lib/locations-utils.ts` | Static module scan, 0 local imports, exports City, County, State, Country, LocationsData | unresolved |
| `src/lib/locations.ts` | Static module scan, 0 local imports, exports LocationData, SearchResult, SearchOptions, searchLocations, getLocationTypeIcon | unresolved |
| `src/lib/markdown-joiner-transform.ts` | Static module scan, 0 local imports, exports markdownJoinerTransform | reachable |
| `src/lib/monitoring/error-monitor.ts` | Static module scan, 3 local imports, exports ErrorPattern, ErrorPatternAction, ErrorCorrelation, ErrorAnalytics, SystemHealthAssessment | unresolved |
| `src/lib/naics-codes-data.ts` | Static module scan, 1 local imports, exports naicsRawData, preprocessNAICSData, processedNAICSCodes | unresolved |
| `src/lib/naics-data.ts` | Static module scan, 1 local imports, exports naicsCodesData, naicsRawData | unresolved |
| `src/lib/naics-static-data.ts` | Static module scan, 2 local imports, exports staticNAICSCodes | unresolved |
| `src/lib/naics-utils.ts` | Static module scan, 0 local imports, exports NAICSCode, NAICSSector, NAICSSubsector, NAICSIndustryGroup, NAICSIndustry | unresolved |
| `src/lib/notification-stream.ts` | Static module scan, 0 local imports, exports registerNotificationConnection, sendNotificationToUser, broadcastNotification | reachable |
| `src/lib/notifications.ts` | Static module scan, 2 local imports, exports CreateNotificationOptions, NotificationFilters, NotificationService | unresolved |
| `src/lib/ocr/example-usage.ts` | Static module scan, 1 local imports, exports extractTextFromImage, processImageDocument, extractTextFromFile | unresolved |
| `src/lib/ocr/simple-ocr-service.ts` | Static module scan, 4 local imports, exports SimpleOCRService, simpleOCR | unresolved |
| `src/lib/organization.ts` | Static module scan, 2 local imports, exports getCurrentOrganization, getOrganizationUsers, updateOrganization, inviteUserToOrganization, updateUserRole | unresolved |
| `src/lib/pricing-service.ts` | Static module scan, 2 local imports, exports PricingPlan, PricingService | reachable |
| `src/lib/pricing.ts` | Static module scan, 2 local imports, exports getActivePricingPlans, isValidPlanType, getPricingPlanByType, clearPricingCache, getValidPlanTypes | unresolved |
| `src/lib/prisma.ts` | Static module scan, 1 local imports | reachable |
| `src/lib/providers/file-manager-provider.tsx` | Static module scan, 2 local imports, exports StorageUploadResult, FileManagerContextValue, FileManagerProvider, useFileManager | unresolved |
| `src/lib/psc-codes-data.ts` | Static module scan, 1 local imports, exports PSCCode, preprocessPSCData, processedPSCCodes | unresolved |
| `src/lib/queries/dashboard-overview.ts` | Static module scan, 4 local imports, exports DashboardOverviewResponse, DASHBOARD_OVERVIEW_QUERY_KEY, fetchDashboardOverview, useDashboardOverview, useWorkspaceNavigation | reachable |
| `src/lib/queries/record-projections.ts` | Static module scan, 1 local imports, exports invalidateRecordProjections | reachable |
| `src/lib/rate-limit.ts` | Static module scan, 2 local imports, exports RateLimitConfig, RateLimitResult, rateLimitConfigs, checkRateLimit, rateLimit | reachable |
| `src/lib/readiness/calculate.ts` | Static module scan, 3 local imports, exports ReadinessSource, calculateReadiness | reachable |
| `src/lib/readiness/contracts.ts` | Static module scan, 2 local imports, exports readinessKinds, ReadinessKind, kindLabels, planDate, eventId | reachable |
| `src/lib/readiness/service.ts` | Static module scan, 6 local imports, exports ReadinessError, listReadinessEvents, readReadiness, saveReadiness | reachable |
| `src/lib/records/api-auth.ts` | Static module scan, 1 local imports, exports requireRecordUser | reachable |
| `src/lib/records/convert-document.ts` | Static module scan, 4 local imports, exports convertApprovedDocumentToRecord | reachable |
| `src/lib/records/schemas.ts` | Static module scan, 1 local imports, exports BillingFrequencyEnum, BillingFrequency, PersonalSubscriptionStatusEnum, PersonalSubscriptionStatus, BillPaymentStatusEnum | reachable |
| `src/lib/records/service.ts` | Static module scan, 2 local imports, exports verifyTenantDocuments, listSubscriptions, createSubscription, updateSubscription, deleteSubscription | reachable |
| `src/lib/recovery/auto-recovery.ts` | Static module scan, 5 local imports, exports RecoveryStrategy, RecoveryAction, RecoveryCondition, RecoveryStep, SuccessCriteria | unresolved |
| `src/lib/redis.ts` | Static module scan, 0 local imports, exports isDistributedRedisConfigured, redis | reachable |
| `src/lib/reminders/ai-suggestions.ts` | Static module scan, 4 local imports, exports getReminderSuggestions, approveReminderSuggestion | reachable |
| `src/lib/reminders/scheduler.ts` | Static module scan, 2 local imports, exports SchedulerProcessOptions, SchedulerProcessResult, processDueReminders | reachable |
| `src/lib/reminders/service.ts` | Static module scan, 3 local imports, exports ReminderItem, listReminders, getReminder, createReminder, updateReminder | reachable |
| `src/lib/reminders/types.ts` | Static module scan, 1 local imports, exports ReminderCategoryEnum, ReminderCategory, REMINDER_CATEGORY_CONFIG, RecurrenceRuleEnum, RecurrenceRule | reachable |
| `src/lib/security-headers.ts` | Static module scan, 0 local imports, exports authSecurityHeaders | unresolved |
| `src/lib/security-monitoring.ts` | Static module scan, 1 local imports, exports SecurityEvent, SecurityEventType, SecuritySeverity, SecurityMonitor, securityMonitor | unresolved |
| `src/lib/security/access-policy.ts` | Static module scan, 1 local imports, exports AccessPermission, canAccessOrganization, canAccessDocument | reachable |
| `src/lib/security/document-route-guard.ts` | Static module scan, 3 local imports, exports guardDocumentMutation | reachable |
| `src/lib/security/platform-admin.ts` | Static module scan, 0 local imports, exports isPlatformAdminId, isPlatformAdmin | reachable |
| `src/lib/security/request-body.ts` | Static module scan, 0 local imports, exports RequestBodyError, readBoundedJson, readBoundedForm | reachable |
| `src/lib/security/share-password.ts` | Static module scan, 0 local imports, exports hashSharePassword, verifySharePassword, isShareActive | reachable |
| `src/lib/server/user-api-keys.ts` | Static module scan, 0 local imports, exports ExtractedApiKeys, extractUserApiKeys, getAIServiceConfig, getPineconeConfig, validateRequiredKeys | unresolved |
| `src/lib/settings-storage.ts` | Static module scan, 0 local imports, exports ApiKeysSettings, FileStorageSettings, VectorSearchSettings, CacheSettings, BillingSettings | unresolved |
| `src/lib/sound-effects.ts` | Static module scan, 0 local imports, exports SoundEffect, useSoundEffects | unresolved |
| `src/lib/storage/attachment-path.ts` | Static module scan, 0 local imports, exports isGenericAttachmentPath | reachable |
| `src/lib/storage/object-key.ts` | Static module scan, 0 local imports, exports validStorageOrganization, workspaceObjectKey | reachable |
| `src/lib/storage/path-utils.ts` | Static module scan, 3 local imports, exports downloadFileWithFallback | reachable |
| `src/lib/stripe-server.ts` | Static module scan, 0 local imports, exports stripe, isStripeConfigured, STRIPE_WEBHOOK_EVENTS, StripeWebhookEventType | reachable |
| `src/lib/stripe.ts` | Static module scan, 0 local imports, exports SubscriptionPlan, PlanDefinition, SUBSCRIPTION_PLANS, getSubscriptionPlans, formatCurrency | reachable |
| `src/lib/stubs/clerk-client.tsx` | Static module scan, 0 local imports, exports ClerkProvider, useAuth, useUser, useClerk, UserButton | unresolved |
| `src/lib/stubs/clerk-server.ts` | Static module scan, 0 local imports, exports WebhookEvent, auth, getAuth, currentUser, verifyToken | unresolved |
| `src/lib/stubs/empty-module.ts` | Static module scan, 0 local imports | unresolved |
| `src/lib/subscription-cleanup.ts` | Static module scan, 2 local imports, exports cleanupOrganizationSubscriptions, ensureSingleActiveSubscription | reachable |
| `src/lib/subscription-manager.ts` | Static module scan, 4 local imports, exports SubscriptionManager | reachable |
| `src/lib/subscription-sync.ts` | Static module scan, 2 local imports, exports SubscriptionSync | reachable |
| `src/lib/supabase.ts` | Static module scan, 0 local imports, exports supabaseAdmin, supabase | reachable |
| `src/lib/supabase/client.ts` | Static module scan, 0 local imports, exports supabase | unresolved |
| `src/lib/suppress-ses-errors.ts` | Static module scan, 0 local imports, exports suppressSESErrors, identifySESSource | unresolved |
| `src/lib/swagger.ts` | Static module scan, 0 local imports | reachable |
| `src/lib/tenant-context.ts` | Static module scan, 1 local imports, exports TransactionClient, TenantContext, createTenantDb, TenantDb | unresolved |
| `src/lib/type-guards.ts` | Static module scan, 1 local imports, exports isProfileCertifications, isKeyProject, isProfilePastPerformance, isSamGovRegistration, isPlanFeatures | unresolved |
| `src/lib/uploadthing.ts` | Static module scan, 0 local imports, exports ourFileRouter, OurFileRouter | reachable |
| `src/lib/usage-tracking.ts` | Static module scan, 2 local imports, exports UsageType, UsageType, UsageCheckResult, TrackUsageInput, UsageTrackingService | reachable |
| `src/lib/utils.ts` | Static module scan, 0 local imports, exports cn, formatBytes, formatDate, sleep, generateId | reachable |
| `src/lib/utils/image-error-handler.ts` | Static module scan, 0 local imports, exports useImageErrorHandler, setupGlobalImageErrorHandler | unresolved |
| `src/lib/utils/timezones.ts` | Static module scan, 1 local imports, exports Timezone, DEFAULT_GOVERNMENT_TIMEZONE, getAllTimezones, getTimezonesByRegion, getUSTimezones | unresolved |
| `src/lib/utils/tree-state-utils.ts` | Static module scan, 1 local imports, exports TreeSnapshot, captureTreeState, logTreeStateChange | unresolved |
| `src/lib/utils/tree-utils.ts` | Static module scan, 1 local imports, exports TreeUtils | unresolved |
| `src/lib/utils/validation.test.ts` | Static module scan, 1 local imports | unresolved |
| `src/lib/utils/validation.ts` | Static module scan, 0 local imports, exports ValidationResult, validateEmail, validateUEI, validateNAICS, validateZipCode | unresolved |
| `src/lib/validation-utils.ts` | Static module scan, 0 local imports, exports ValidationConfig, ValidationContext, ValidationError, FieldValidationResult, FormValidationResult | unresolved |
| `src/lib/validation/document-schemas.ts` | Static module scan, 1 local imports, exports deadlineSchema, contractAnalysisSchema, documentAnalysisSchema, contractAnalyzerResultSchema, metadataAnalyzerResultSchema | unresolved |
| `src/lib/validation/document-sections.ts` | Static module scan, 0 local imports, exports UnifiedUpdateSchema, AddPermissionSchema, CreateShareSchema, UpdateStatusSchema, AddEntitiesSchema | reachable |
| `src/lib/validations-optimized.ts` | Static module scan, 1 local imports, exports FastStringSchema, FastOptionalStringSchema, FastEmailSchema, FastUrlSchema, BasicProfileSchemaOptimized | unresolved |
| `src/lib/validations.ts` | Static module scan, 0 local imports, exports IdParamSchema, OrganizationCreateSchema, OrganizationUpdateSchema, ProfileUpdateSchema, UserUpdateSchema | reachable |
| `src/lib/validations/audit-log.ts` | Static module scan, 0 local imports, exports AuditLogBaseSchema, ProfileAuditSchema, BillingAuditSchema, DocumentAuditSchema, APIKeyAuditSchema | unresolved |
| `src/lib/validations/certifications.ts` | Static module scan, 1 local imports, exports TimeUnitSchema, OrganizationLevelSchema, CertificationPrioritySchema, CertificationStatusSchema, VerificationStatusSchema | unresolved |
| `src/lib/validations/naics.ts` | Static module scan, 0 local imports, exports NAICSLevelSchema, NAICSHierarchySchema, NAICSCodeSchema, NAICSSearchFiltersSchema, NAICSSearchResultSchema | unresolved |
| `src/lib/validations/simple-certification-form.ts` | Static module scan, 0 local imports, exports SimpleCertificationFormSchema, SimpleCertificationFormData | unresolved |
| `src/naics.ts` | Static module scan, 0 local imports, exports NAICSNationalIndustry, NAICSIndustry, NAICSIndustryGroup, NAICSSubsector, NAICSSector | unresolved |
| `src/notification-context.tsx` | Static module scan, 2 local imports, exports NotificationOptions, NotificationProvider, useNotifications, useNotify | unresolved |
| `src/organization.ts` | Static module scan, 0 local imports, exports AIFeaturesSettings, NotificationSettings, SecuritySettings, BillingSettings, IntegrationSettings | unresolved |
| `src/proxy.ts` | Static module scan, 0 local imports, exports isProtectedRoute, config | entry |
| `src/security-monitoring.ts` | Static module scan, 1 local imports, exports SecurityMiddlewareConfig, SecurityMonitoringMiddleware, securityMonitoringMiddleware, monitorRequest | unresolved |
| `src/stores/audit-log-store.ts` | Static module scan, 1 local imports, exports useAuditLogStore, useAuditLogFilters, useAuditLogSelection, useAuditLogStats | unresolved |
| `src/stores/document-chat-store.ts` | Static module scan, 3 local imports, exports AIModelEntry, AIFeaturesState, AIUsageState, AISearchState, AISlice | unresolved |
| `src/stores/imagerouter-store.ts` | Static module scan, 0 local imports, exports ImageRouterModel, useImageRouterStore | unresolved |
| `src/stores/opportunities-store.ts` | Static module scan, 1 local imports, exports useOpportunitiesStore | unresolved |
| `src/stores/profile-store.ts` | Static module scan, 2 local imports, exports useProfileStore, useCurrentProfile, useFetchGovDatabase, useGetGovCertificationById, useAddCertification | unresolved |
| `src/stores/validation.ts` | Static module scan, 1 local imports, exports validateProfileData, validateUserData, validateOpportunityFilters | unresolved |
| `src/styles/_keyframe-animations.scss` | Inventory only | — |
| `src/styles/_variables.scss` | Inventory only | — |
| `src/styles/markdown.css` | Text indexed, 51 lines | — |
| `src/styles/react-pdf.css` | Text indexed, 11 lines | — |
| `src/swagger-ui-react.d.ts` | Static module scan, 0 local imports | unresolved |
| `src/types/api.ts` | Static module scan, 0 local imports, exports BaseApiResponse, ApiSuccessResponse, ApiErrorResponse, PaginatedResponse, ApiErrorCode | unresolved |
| `src/types/audit-log.ts` | Static module scan, 0 local imports, exports BaseAuditLog, AuditLogWithUser, BillingAuditData, BillingAuditMetadata, BillingAuditLog | unresolved |
| `src/types/certifications.ts` | Static module scan, 0 local imports, exports CertificationStatus, UserCertification, CertificationFormData, GovCertificationDefinition, GovCertificationDatabase | unresolved |
| `src/types/chat.ts` | Static module scan, 1 local imports | unresolved |
| `src/types/competencies.ts` | Static module scan, 1 local imports | unresolved |
| `src/types/document-processing.ts` | Static module scan, 1 local imports | reachable |
| `src/types/documents.ts` | Static module scan, 1 local imports | reachable |
| `src/types/external-data.ts` | Static module scan, 3 local imports, exports ExternalContact, Link, Award, DataProvider, DataProviderConfiguration | unresolved |
| `src/types/global-enums.ts` | Static module scan, 0 local imports, exports DataSourceId, DataSourceInfo, DATA_SOURCE, getDataSourcesByCategory | reachable |
| `src/types/index.ts` | Static module scan, 1 local imports, exports UserRole, Plan, Address, OrganizationSettings, OrganizationFeatures | reachable |
| `src/types/naics.ts` | Static module scan, 0 local imports, exports NAICSNationalIndustry, NAICSIndustry, NAICSIndustryGroup, NAICSSubsector, NAICSSector | unresolved |
| `src/types/organization.ts` | Static module scan, 0 local imports, exports AIFeaturesSettings, NotificationSettings, SecuritySettings, BillingSettings, IntegrationSettings | unresolved |
| `src/types/profile.ts` | Static module scan, 0 local imports, exports UserCertification, Profile, BrandVoice, BrandTone, GeographicPreferenceType | unresolved |
| `src/types/swagger-ui-react.d.ts` | Static module scan, 0 local imports | unresolved |
| `src/types/vendor.d.ts` | Static module scan, 0 local imports | unresolved |
| `tailwind.config.ts` | Static module scan, 0 local imports | unresolved |
| `tests/account-deletion-assets.test.ts` | Static module scan, 4 local imports | unresolved |
| `tests/action-center.test.ts` | Static module scan, 1 local imports | unresolved |
| `tests/ai-metrics-billing.test.ts` | Static module scan, 3 local imports | unresolved |
| `tests/assistant-module.test.ts` | Static module scan, 3 local imports | unresolved |
| `tests/audit-security-poc.test.ts` | Static module scan, 4 local imports | unresolved |
| `tests/auth-flow.test.ts` | Static module scan, 4 local imports | unresolved |
| `tests/billing-period.test.ts` | Static module scan, 2 local imports | unresolved |
| `tests/cache-recovery-flush.test.ts` | Static module scan, 2 local imports | unresolved |
| `tests/database-rate-limit.test.ts` | Static module scan, 2 local imports | unresolved |
| `tests/document-analysis-worker.test.ts` | Static module scan, 5 local imports | unresolved |
| `tests/document-comparison.test.ts` | Static module scan, 1 local imports | unresolved |
| `tests/document-file-attachment.test.ts` | Static module scan, 6 local imports | unresolved |
| `tests/document-intelligence.test.ts` | Static module scan, 6 local imports | unresolved |
| `tests/document-job-registration.test.ts` | Static module scan, 10 local imports | unresolved |
| `tests/document-processing.test.ts` | Static module scan, 4 local imports | unresolved |
| `tests/document-queue-failure.test.ts` | Static module scan, 4 local imports | unresolved |
| `tests/document-revisions.test.ts` | Static module scan, 2 local imports | unresolved |
| `tests/document-scoring.test.ts` | Static module scan, 2 local imports | unresolved |
| `tests/document-security.test.ts` | Static module scan, 4 local imports | unresolved |
| `tests/e2e-audit-workflow.test.ts` | Static module scan, 17 local imports | unresolved |
| `tests/editor-ai-auth.test.ts` | Static module scan, 3 local imports | unresolved |
| `tests/embedding-contract.test.ts` | Static module scan, 5 local imports | unresolved |
| `tests/enhanced-chat-security.test.ts` | Static module scan, 4 local imports | unresolved |
| `tests/evidence-packs.test.ts` | Static module scan, 2 local imports | unresolved |
| `tests/experience-module.test.ts` | Static module scan, 1 local imports | unresolved |
| `tests/full-processing-worker.test.ts` | Static module scan, 4 local imports | unresolved |
| `tests/generic-attachment-path.test.ts` | Static module scan, 1 local imports | unresolved |
| `tests/health-route.test.ts` | Static module scan, 2 local imports | unresolved |
| `tests/imagerouter-catalog.test.ts` | Static module scan, 1 local imports | unresolved |
| `tests/inbox-contracts.test.ts` | Static module scan, 2 local imports | unresolved |
| `tests/local-extraction-regression.test.ts` | Static module scan, 2 local imports | unresolved |
| `tests/markdown-stream-boundaries.test.ts` | Static module scan, 1 local imports | unresolved |
| `tests/media-security.test.ts` | Static module scan, 4 local imports | unresolved |
| `tests/object-url-lifecycle.test.tsx` | Static module scan, 1 local imports | unresolved |
| `tests/office-spreadsheet.test.ts` | Static module scan, 2 local imports | unresolved |
| `tests/openrouter-contract.test.ts` | Static module scan, 3 local imports | unresolved |
| `tests/personal-records.test.ts` | Static module scan, 4 local imports | unresolved |
| `tests/platform-admin-routes.test.ts` | Static module scan, 5 local imports | unresolved |
| `tests/policy-terms.test.ts` | Static module scan, 2 local imports | unresolved |
| `tests/processing-state.test.ts` | Static module scan, 2 local imports | unresolved |
| `tests/readiness.test.ts` | Static module scan, 2 local imports | unresolved |
| `tests/record-insights.test.ts` | Static module scan, 1 local imports | unresolved |
| `tests/regression/document-edits-billing.test.ts` | Static module scan, 7 local imports | unresolved |
| `tests/regression/folder-model-ui.test.ts` | Static module scan, 1 local imports | unresolved |
| `tests/regression/lifekeeper-core.test.ts` | Static module scan, 5 local imports | unresolved |
| `tests/regression/lifekeeper-pglite-persistence.test.ts` | Static module scan, 0 local imports | unresolved |
| `tests/regression/security-streaming.test.ts` | Static module scan, 6 local imports | unresolved |
| `tests/release-boundaries.test.ts` | Static module scan, 6 local imports | unresolved |
| `tests/reminders-module.test.ts` | Static module scan, 5 local imports | unresolved |
| `tests/security-monitor.test.ts` | Static module scan, 3 local imports | unresolved |
| `tests/settings-encryption.test.ts` | Static module scan, 1 local imports | unresolved |
| `tests/storage-private-bucket.test.ts` | Static module scan, 4 local imports | unresolved |
| `tests/stream-fallback.test.ts` | Static module scan, 2 local imports | unresolved |
| `tests/tenant-context.test.ts` | Static module scan, 2 local imports | unresolved |
| `tests/tenant-vector-purge.test.ts` | Static module scan, 2 local imports | unresolved |
| `tests/test-env.cjs` | Static module scan, 0 local imports | unresolved |
| `tests/usage-limits.test.ts` | Static module scan, 2 local imports | unresolved |
| `tests/vault-operations.test.ts` | Static module scan, 3 local imports | unresolved |
| `tests/vectorization-worker.test.ts` | Static module scan, 4 local imports | unresolved |
| `tests/workspace-boundaries.test.ts` | Static module scan, 4 local imports | unresolved |
| `tests/workspace-summary-availability.test.ts` | Static module scan, 4 local imports | unresolved |
| `tsconfig.build.json` | Text indexed, 105 lines | — |
| `tsconfig.json` | Text indexed, 29 lines | — |
