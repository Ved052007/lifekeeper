# Codebase map

## Checkpoint 9 • Active paths

User routes read current membership before accessing cached Clerk profile attributes. Profile writes recheck actor and active workspace. The assistant routes through orchestrator, scoped tools, retrieval and evidence revalidation. Confirmations use write-intents and transactional record services. Reminder edits share scheduling metadata across records and reminder APIs. Workers check run ownership before publishing state. See [local audit](FINAL_AUDIT.md). Earlier loop sections are historical.


Loop 0 snapshot of the working tree on `main`, based on `b4aa5ef`. The baseline includes pre-existing staged and unstaged application edits. See [verification scope](VERIFICATION.md).

## Runtime and entry points

| Area | Verified implementation |
| --- | --- |
| App | Next.js 16.3.8 App Router, React and React DOM 19.3.0, TypeScript, Node 24.11.0, and npm 11.9.0. `src/app/` contains 20 explicit pages and 175 route handlers, including two path aliases. The build manifest adds framework pages. |
| Shell | `src/app/layout.tsx` composes Clerk, TanStack Query, next-themes, loading, and notifications. `src/components/layout/lifekeeper-shell.tsx` controls workspace navigation and query invalidation. Tailwind, `globals.css`, Radix primitives, Lucide icons, DM Sans, and DM Serif Display supply the visual foundation. |
| Client state | TanStack Query holds server data in several screens. Context holds notifications and loading. Zustand stores under `src/stores/` also fetch profile, folder, conversation, model, and audit data. Records summary and parts of the vault fetch directly. |
| Identity | `src/proxy.ts` uses Clerk 6.39.7 for page protection. Route handlers still enforce identity and access. `src/lib/auth.ts` and `src/lib/auth/provision-user.ts` map Clerk identities to application users and workspaces. Clerk webhooks live under `src/app/api/v1/webhooks/clerk/`. |
| Authorization | `src/lib/security/access-policy.ts`, `src/lib/security/platform-admin.ts`, `src/lib/records/api-auth.ts`, and handler-level ownership and organization predicates govern access. `src/lib/tenant-context.ts` sets a transaction-local database context. `src/lib/db/tenant-context.ts` adds organization filters and is a distinct implementation. |
| API | `src/app/api/v1/` covers documents (29 handlers), AI (18), billing (14), records (11), reminders (10), admin (10), and search, folders, organizations, account, audit, notifications, storage, integrations, health, and other supporting endpoints. `/api/inngest`, `/api/docling/[...path]`, editor AI, and UploadThing also have routes outside `/api/v1`. |
| Deployment | `next.config.mjs` enables typed routes and standalone output, with Webpack for `npm run build` and Turbopack for development. `.github/workflows/validation.yml` installs with npm and runs build, type, lint, Jest, and regression gates. `docs/DEPLOYMENT.md` documents scheduled calls and managed services. The Docling worker has a separate Dockerfile. No tracked `vercel.json` or root container configuration was found. |

## Data and services

- **Persistence.** `prisma/schema.prisma` defines PostgreSQL through `DATABASE_URL` and `DIRECT_URL`. `src/lib/db.ts` owns the Prisma client and `src/lib/prisma.ts` re-exports it. Before generation the installed packages were Prisma CLI 6.19.3 and `@prisma/client` 6.15.0. The build generated client code reporting 6.19.3. Seven tracked SQL migrations cover initial schema, billing leases, audit events, saved searches, incident acknowledgment, table privacy, and rate limits. The table privacy migration revokes browser roles and enables RLS. Application-level authorization remains essential.
- **Primary models.** `Organization`, `User`, `Profile`, and `LifeProfile` identify accounts and settings. `Folder` and `Document` hold vault state, processing metadata, sharing and analysis. `LifeAsset`, `PersonalSubscription`, `PersonalBill`, `PersonalWarranty`, and `LifeReminder` support records and link documents to selected records. `Conversation` and `SavedSearch` hold user features. Notifications, billing, usage, audit, security incidents, account deletion, and AI analytics have separate models. Current document links use domain-specific fields. The schema has no general entity graph, version history, readiness event, action center, or evidence collection model.
- **Storage.** `src/lib/supabase.ts` initializes Supabase clients (SDK 2.56.0). Vault uploads, attachments and downloads use document handlers and path helpers. The upload handler has a development disk fallback and rejects missing private storage in production. UploadThing and generic storage handlers form additional upload surfaces. Private bucket provisioning is scripted in `scripts/ensure-storage-bucket.mjs`. Live storage policy remains unverified.
- **Extraction.** `src/lib/file-processing/index.ts` dispatches local parsers including `pdf-parse`, Mammoth, ExcelJS, and Tesseract. `src/lib/file-processing/processors/docling-processor.ts` calls the optional FastAPI worker. `src/lib/ai/intelligence/extractor.ts` uses Gemini when configured and can use an explicit heuristic path for readable text. `approval-service.ts` applies reviewed output and record conversions. The UI entry points are `vault-upload-dialog.tsx`, `vault-document-detail.tsx`, and `vault-document-review.tsx` under `src/components/documents/`.
- **AI and retrieval.** AI SDK 7.0.128, provider adapters, routing, streaming and metering live in `src/lib/ai/`. The life assistant runs through `/api/v1/ai/assistant` and `assistant/{orchestrator,tools}.ts`. Document chat, embedding/chunking, namespace management, vector and hybrid search use the AI routes and `src/lib/ai/services/`. Pinecone is the configured vector integration. pgvector fallback has explicit configuration controls. Global search and saved-search APIs are separate from the assistant.
- **Jobs and reliability.** Inngest 3.54.2 serves `src/app/api/inngest/route.ts` using the explicit worker list in `src/lib/inngest/functions/index.ts`. It includes basic, full, analysis, scoring, cancellation, vectorization, and reminders. The SDK reports dispatch errors and the route handlers preserve newer run state when scheduling fails. Cron handlers cover reminders and account deletion. Stripe webhook leases, PostgreSQL rate limits, Redis/Upstash cache, notifications and SSE are separate paths. See [priority findings](ISSUES.md).
- **Configuration and quality.** `.env.example`, `env.production.example`, and `scripts/validate-production-env.mjs` document or validate service settings. `.env.local` was present and ignored. Runtime sources and deployment templates disagree about `DIRECT_URL`. `package-lock.json` is the CI lockfile and `bun.lock` is also present. The manifest declares 133 dependencies and 11 dev dependencies. Jest, Node regression tests, and PGlite migration replay are the existing automated layers. No Playwright or Cypress suite was found. See [actual commands and coverage limits](VERIFICATION.md).

Loop 1 aligned the configuration templates on `DIRECT_URL`. The migration history now includes `20261128102500_restore_life_records_schema`, bringing replayed PostgreSQL into sync with the existing Prisma model. Generic attachment routes accept only the formats produced by the attachment uploader. Vault objects continue through document authorization and download handlers.

Loop 2 adds scoped archive tokens, a reusable `RecordStatus` and the archive preview in `src/components/design-system/`. The existing `/components-showcase` route hosts the preview alongside the current component examples and uses the root theme provider. The inspector uses the shared Radix sheet. See [design and adoption standards](DESIGN_DIRECTION.md).

Loop 3 applies the archive design to the workspace shell and other product surfaces via `body:has(.archive-app)` in `src/app/globals.css`. Shared dialogs and menus inherit the palette when they render into a portal. The shell keeps global search and upload lazy, separates compact navigation from desktop navigation, and links directly to the existing routes. `AuthFrame` in `src/components/layout/auth-frame.tsx` wraps the existing Clerk components. Text quick preview reads the existing document detail endpoint on demand and scopes the transient query to the active identity and document.

## Loop 4 architecture boundaries

| Capability | Entry point and ownership |
| --- | --- |
| Structured extraction and attribution | `src/lib/ai/intelligence/extractor.ts` converts readable input into the existing Zod contract. `src/lib/documents/source-evidence.ts` locates literal text from the supplied snapshot and returns its original text and offsets. Vision-only extraction can produce fields with no verified text citation. Page attribution requires separate extraction metadata. |
| Confirmed relationships | `src/lib/records/convert-document.ts` coordinates explicit conversion through the existing record services. It uses one serializable transaction for relationship validation, all writes and the source document's linked-record metadata. Individual record routes continue to use the same CRUD functions. |
| Document revisions | `src/lib/documents/revisions.ts` owns the existing document JSON revision section, including tenant-scoped read and write and legacy empty-object support. This section stores revision metadata. Immutable file snapshots, version comparisons and version-aware evidence remain scheduled work. |
| Background execution | `src/app/api/inngest/route.ts` continues to register the existing worker list. `src/lib/documents/processing-state.ts` owns processing and run transitions. The intelligence review and explicit conversion endpoint can reuse these contracts in Loop 5. |
| Insights and actions | Existing analysis action items and record reminders are inputs for the later insight and action loops. Durable insight deduplication, action resolution and cross-entity traversal are scheduled for their respective loops. |

The import audit resolved literal static imports, exports, dynamic imports, require calls, type imports and test mocks from the Next app entry points, tests, tooling and configuration. It traced 201 Next roots, 602 component source modules and 286 library source modules before the changes. A missing edge is a review signal. Public routes, configuration references, nonliteral imports, assets and external API consumers need separate checks before removal.

## Loop 5 Universal Smart Inbox

`/documents/inbox` is protected by the document workspace route matcher. It captures files through the existing upload endpoint with an Inbox flag. The existing private storage configuration and upload validation apply. Inbox capture reserves a tenant-specific document ID derived from the file bytes. Duplicate requests reopen the document. A storage object is cleaned up after a failed insert only after a read confirms that the object is unused.

`src/lib/inngest/functions/process-inbox.ts` processes each captured document with the existing file processor and structured extractor. It checks the document scope and run ID before persistence. Model output and source text stay in the document store. Queue events and durable step outputs contain IDs and status only.

The inbox API lists scoped documents and exposes selected evidence and suggestions. Acceptance uses existing record services in one serializable transaction. It can link an asset, a one-time bill or paid expense, a warranty, and a reminder to the original document. Review stores the decision alongside the extraction so retries can reuse it. The workflow uses existing document and record tables and migrations.

## Loop 6 Connected Life Graph

`src/lib/life-graph/` owns typed links and their workspace-scoped picker. `/api/v1/relationships` serves record lookup, immediate neighbors, and confirmation, type change and removal. `/records/connections` displays a single record and its neighbors. Document, asset, bill, subscription and reminder details link into it and accept direct navigation back to the source records. Insurance policies use the existing insurance document category. People, events and evidence collections use named references in the graph.

`life_graph_nodes` references existing records through workspace-qualified foreign keys. `life_graph_edges` stores one canonical pair with an explicit type, indexes for both directions and a removal timestamp. Both tables are server-only. Native record deletion cascades its graph rows. Soft-deleted documents are filtered from graph lookup and traversal. The asset view suggests saved attachments, existing reminders and exact identifier mentions in recent extracted text. The original record fields remain the source for their domain workflows.

## Loop 7 Change Impact Intelligence

The document detail links to `/documents/compare`. `/api/v1/documents/compare` lists workspace documents and recent saved pairs, compares two active originals, and saves a pair on explicit request. `src/lib/documents/comparisons.ts` retrieves sources through the existing private storage helper and reparses text PDFs for page evidence. `compare-text.ts` matches recognized terms, normalizes unambiguous numeric formatting, and returns literal excerpts and suggested checks.

`document_comparisons` holds a single canonical pair with an earlier/current direction and a saved date. Both foreign keys include the workspace. The earlier and current files remain existing document rows. Soft-deleted endpoints are filtered and hard deletes cascade their comparison links. Legacy revision metadata remains available through its existing endpoint.

## Loop 8 Hidden Opportunity & Risk Detector

`/records/insights` opens from Personal Records. `/api/v1/records/insights` reads current findings and accepts explicit review transitions. `src/lib/insights/service.ts` loads scoped bill, warranty, subscription, reminder, document and graph facts. `detect.ts` evaluates those facts and derives finding IDs from the kind and material evidence. Document evidence comes from readable stored text or native document sections.

`life_insights` stores the workspace-qualified ID, first detection, review status, revision and snooze date. Evidence is evaluated from current sources. The scheduled Inngest scan registers new findings without overwriting reviews. Review writes use a revision check and leave the source records to their existing editors.

## Loop 9 Intelligent Action Center

`/records/actions` opens from the workspace navigation and Overview. Its private API at `/api/v1/records/actions` projects current reminders, insights, Inbox reviews, saved comparisons and renewals. `src/lib/actions/sources.ts` defines stable action IDs and collapses overlapping reminders. `contracts.ts` defines visible priority and view rules. `service.ts` builds the weekly briefing and handles confirmed actions.

Reminder and insight decisions update the records that own those workflows. Inbox decisions remain in Smart Inbox. `life_actions` stores review state for actions without a corresponding native status and local snoozes or dismissals of Inbox prompts. Created follow-ups use a deterministic reminder ID and existing record validation.

## Loop 10 Life Readiness Simulator

`/records/readiness` lists graph events and opens their preparation plans. `/api/v1/records/readiness` reads and previews an event, and saves dates, details and checklist decisions. `src/lib/readiness/service.ts` projects linked records from the existing graph. `calculate.ts` calculates date comparisons, preparation steps and recorded costs.

`life_readiness_plans` stores the target, template, revision and review decisions. A typed workspace-qualified foreign key ties it to a graph event. `src/lib/documents/recorded-text.ts` and `recorded-terms.ts` supply source text and explicit date terms to both readiness and the risk detector. A fingerprint of the linked document revisions scopes a completed document review.

## Loop 11 Claim & Evidence Pack Generator

`src/lib/evidence-packs/` owns case state, source selection, text-copy preview and ZIP assembly. `/records/evidence-packs` and its private API reuse graph evidence collections and case context. `LifeEvidencePack` stores the editable narrative and revision. `LifeEvidenceDocument` references existing vault documents and stores the chosen presentation, source digest and text ranges. Original bytes use the existing private storage adapter.

## Loop 12 Cross-Feature Integration

`src/lib/documents/policy-terms.ts` parses literal policy numbers, insurer, vehicle identifier and dates. `policy-versions.ts` supplies possible neighboring editions and a unique vehicle match to Inbox and comparison. Inbox confirmation creates the canonical graph edge and any selected reminder through the existing transaction. Approved Inbox detail reads current graph associations. Saved comparisons and source-dependent findings continue to feed Action Center. `src/lib/queries/record-projections.ts` invalidates the existing client projections after integrated writes.

## Loop 13 Performance Optimization

`/api/v1/dashboard/navigation` supplies the sidebar storage badge and header alerts on secondary routes. `src/lib/dashboard/navigation.ts` shares the storage and reminder projections with Overview. The workspace and Overview use one invalidation prefix with actor and organization cache scope. Records loads the nondefault panels and conversion dialog when selected. Smart Inbox loads the file viewer on request. The intelligence extractor reuses normalization and literal excerpt lookups within one extraction call.

## Loop 14 Security, Privacy & Reliability

- `src/lib/storage/object-key.ts`, `path-utils.ts` in the same directory and `src/lib/local-storage.ts` resolve originals from the document's recorded workspace. Generic attachments use their own namespace checks and the record role gate. Permanent deletion revokes document reads before cleanup and preserves the row for retry when the storage provider is unavailable.
- `src/lib/security/request-body.ts` bounds JSON and multipart reads. `src/lib/rate-limit.ts` supports stable per-account limits across the Redis, PostgreSQL and bounded in-memory paths. Account export, evidence archive export, generic attachment upload and Vault chat use stable account identifiers.
- `src/lib/ai/document-chat-context.ts` checks index excerpts against active recorded text and serializes document data separately from server instructions. The Vault chat client sends conversation text. The server selects source documents and excerpts. Detailed diagnostics require a configured platform administrator.

## Earlier release release audit

- `src/lib/audit/query-service.ts` resolves the signed-in account to the active local user and organization before audit detail, correlation, list, summary and export reads.
- The platform allowlist in `src/lib/security/platform-admin.ts` gates global organization, vector, metrics and diagnostic operations. The hybrid search handler checks the caller's workspace and active document before calling the provider.
- `scripts/validate-production-env.mjs` checks the deployed configuration shape. The [deployment guide](../DEPLOYMENT.md) records runtime, storage, webhook, scheduler and staging verification requirements.
