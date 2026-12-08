# Phase 0 baseline harness

Run from the repository root with Node 24 and npm 11. The snapshot copies tracked working files, including the staged and unstaged overlays, and saves SHA-256 digests of the input files and both Git diffs. Choose a fresh name when the inputs change. The original run used `phase-zero` and the audit revision `10de146`, with the user's working lockfile. It used Windows, Node 24.11.0 and npm 11.9.0. CI's Linux environment is a separate build target.

```powershell
node scripts/evolution/phase-zero-snapshot.mjs phase-zero
Push-Location .cache/evolution/phase-zero
npm ci --ignore-scripts --no-audit --no-fund
Pop-Location
node scripts/evolution/phase-zero-gates.mjs phase-zero prepare
node scripts/evolution/phase-zero-gates.mjs phase-zero checks
node scripts/evolution/phase-zero-gates.mjs phase-zero build
node scripts/evolution/phase-zero-inventory.mjs phase-zero
```

`checks` runs every gate before reporting its aggregate exit. Consult `gates-checks.json` for the individual exits. `build` uses synthetic Clerk configuration and the application's usual font download. The development replay uses Latin font faces from that emitted build. `PHASE0_FONT_FIXTURE` can point to an existing local Next font mock for an offline replay.

Set `PHASE0_PGLITE_SOCKET` to the absolute CJS entry extracted from `@electric-sql/pglite-socket@0.1.3`, `PHASE0_INNGEST` to the absolute executable from `inngest-cli@1.53.0`, and `PHASE0_CHROMIUM` to the Chromium executable. The runner loads the socket explicitly alongside the project's locked PGlite 0.5.8 and verifies that it listens on IPv4 loopback. Create the extraction and CLI installation in a tooling directory outside the snapshot. The executed sample used Chrome 158.0.8127.108.

Set `PHASE0_OCR_LANGUAGE` to the absolute path of `eng.traineddata.gz` from `@tesseract.js-data/eng`, under `4.0.0_best_int`. The file SHA-256 is `45b4cb346724ac1774f1c36f42f182b887bcdb28ebe63e6fff90ac41f3fcff91`. Local OCR uses the emitted Tesseract worker and WASM files with this offline fixture.

```powershell
$env:PHASE0_FIXTURE_DATE = '2026-12-08'
node scripts/evolution/phase-zero-policy-run.mjs phase-zero
node scripts/evolution/phase-zero-standalone.mjs phase-zero
```

Without `PHASE0_FIXTURE_DATE` the runner uses the current UTC day. The fixture includes five identities across two workspaces. Editor maps to the native `MEMBER` role, platform access is independently allowlisted, and the platform user's workspace role is `VIEWER`. The harness supplies a per-run fixture identity to Clerk stubs in a disposable dev copy. Next, Prisma, the local disk adapter, the Inngest dev server, PDF extraction and the heuristic extractor execute their normal code. The emitted build uses the app's regular Clerk middleware with dummy keys and tests signed-out behavior. Browser screenshots and the evidence ZIP use synthetic material. Runtime logs, browser profiles, hashes, `policy.json`, `standalone.json`, and the generated inventory live under `.cache/evolution/<name>-evidence`.

## Entry points exercised

| User or caller | Entry and authority | Read or write, side effect and verification |
| --- | --- | --- |
| Editor and owner | Smart Inbox and `POST /api/v1/documents/upload` use the caller's organization and document policy | Writes original to a private local directory, deduplicates by tenant and bytes, inserts the queued document, dispatches Inngest. Same bytes uploaded under a second tenant created a separate document. |
| Local queue | `/api/inngest` → `process-smart-inbox` checks organization, document and run before processing | Reads the original, parses PDF and writes extraction and job state. Unreadable input, persisted failure and retry with a new run were observed. |
| Editor, viewer, foreign user and platform user | `GET` and `POST /api/v1/inbox` require a scoped record account and an active document. Review additionally checks write role and run. | Accepted two matching versions, linked the vehicle, created one reminder after repeated review. Viewer writes and foreign reads denied. Cross-tenant vehicle rejected before link mutation. |
| Editor and owner | `/documents/compare` and `GET`/`POST /api/v1/documents/compare` resolve the pair inside the workspace. Saving requires write access. | Reopened changed dates, premium and deductible with page evidence. Repeated save produced one history entry. Chromium exercised keyboard focus and navigation. |
| Owner and editor | `POST /api/v1/records/actions` applies the supplied action version. `PATCH /api/v1/reminders/[id]` checks workspace role and scopes the target through the native service. | Version comparison action resolved. The reminder date moved to the approved policy expiry through a distinct native edit. Viewer mutation was denied. No delivery service was configured. |
| Owner, viewer and foreign user | `POST /api/v1/records/evidence-packs` checks write role, pack revision, selected active docs and review flags. | Reads stored text and the original file, emits a private no-store ZIP. CRC, redaction and original SHA-256 verified. Unconfirmed original, viewer export and foreign export denied. |
| Owner and anonymous bearer | `/api/v1/documents/[id]/share` checks same-tenant document and share rights. `POST /api/v1/shared/[token]` checks token, expiry and requested mode. | Anonymous preview worked before deletion and returned 404 after deletion. Download was disabled on the link. The owner could still retrieve the byte-identical original from the direct download route. |
| Tenant member and platform allowlist | `/api/v1/admin/organizations` verifies the allowlisted Clerk ID and active user | Platform read passed and ordinary owner access returned 403. |
| Tenant member | `/api/v1/search/global` scopes the document and five native records queries to the caller | Exact policy-number lookup tested first five results against two relevant in-tenant versions and a byte-identical foreign document. |

## External entry points

The source inventory records every declared method and the source references for actors, roles, ownership, mutations, cache, external calls and test candidates. Those fields are module-level clues for routes sharing handlers. Missing fields and indirect calls require a manual trace. The external subset is listed separately in `inventory.json` alongside nine registered Inngest functions and two worker schedules, `scanWorkspaceInsights` at 06:00 and `processScheduledReminders` every 15 minutes.

| Caller | Source entry | Scope and verification |
| --- | --- | --- |
| Inngest | `GET`, `POST`, `PUT /api/inngest` | SDK handler and production signing key configuration. Local Inbox dispatch and execution passed. Hosted registration and signing are UNVERIFIED. |
| Scheduler | `GET`/`POST /api/v1/cron/hard-delete`, `process-reminders`, `sync-subscriptions` | Hard delete uses the cron secret. Reminder handler accepts the cron or internal secret and can run a scoped dry run. Stripe sync uses the internal key. Hosted deletion, scheduled notification delivery and subscription reconciliation are UNVERIFIED. |
| Clerk, Stripe and GitHub | `POST /api/v1/webhooks/clerk`, `POST /api/v1/webhooks/stripe`, `GET`/`POST /api/webhooks/github-discord` | Clerk Svix signature, Stripe signature and event lease, GitHub signature and forwarding to Discord. Actual provider delivery is UNVERIFIED. |
| UploadThing | `GET`, `POST /api/uploadthing` | UploadThing route adapter with an editor uploader. Its app middleware records a timestamp. External caller authentication, callback and storage behavior are UNVERIFIED. |
| Public health and share clients | `GET`/`HEAD /api/v1/health`, `GET /api/v1/health/db`, `GET /api/v1/health/detailed`, `POST /api/v1/shared/[token]` | Loopback liveness, redacted database health and token preview and revocation checked. Detailed health payload coverage remains source-level. |

## Retained data map

`inventory.json` records Prisma model names, SQL table names, migration references, and direct Prisma reader and writer candidates. SQL-only join tables are listed for follow-up. The policy workflow's traced storage is below. Raw SQL, dynamically constructed delegates, relation traversals and grants need source review where a phase depends on them.

| Storage | Migration lineage | Exercised readers and writers |
| --- | --- | --- |
| `organizations`, `users`, `documents` | Initial schema plus active-record and permission changes from later migrations | `getCurrentUser`, Inbox scope, upload route, Inbox worker and review, comparison, download, share token read and revocation. |
| `life_assets`, `life_reminders`, `personal_bills`, `personal_subscriptions` | `20261128102500_restore_life_records_schema` | Records service, Inbox review conversion and reminder service. Synthetic legacy, zero price and EUR fixtures enter through the isolated seed. |
| `life_graph_nodes`, `life_graph_edges` | `20261128120000_connected_life_graph` | Inbox acceptance, typed asset relationship and pack node creation. The linked vehicle is read back from Inbox detail. |
| `document_comparisons`, `life_actions` | `20261129120000_document_comparisons`, `20261129140000_life_actions` | Comparison candidates, history save and read, action review and resolved history. |
| `life_evidence_packs`, `life_evidence_documents` | `20261129160000_life_evidence_packs` | `saveEvidence`, `previewEvidence`, `exportEvidence` and related active document and recorded source text reads. |

Phase 0 replays the existing application contracts and migration history. The synthetic processes shut down after their checks, and all app state was confined to the disposable runtime. Timing and memory figures describe the verification host and fixture.
