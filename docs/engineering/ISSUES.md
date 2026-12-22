# Issue inventory

## Phase 12 • Checkpoint 9

| Priority | Cause and location | Disposition |
|---|---|---|
| P0 | auth.ts could return a deactivated user after provisioning. UserUpdateSchema passed unrecognized fields into a database write. | Guard identity and workspace after lookup and on write. Strict preferences. auth-flow and account-session passed. Hosted lifecycle open. |
| P1 | UTC formatting disagreed with profile days. Old delivery keys could suppress rescheduled alerts. Partial record edits reset channel defaults. | Scheduler, reminder and record services, schemas, UI, assistant and global search updated. Local dates, channel retention, metadata ownership and concurrent delivery tested. Real receipt open. |
| P1 | Processor logs contained document details. Superseded jobs could emit stale outcomes. Partial vector writes could outlive failed indexing. | Scoped worker, redacted errors and generation-specific cleanup. Processor and embedding tests passed. Provider cleanup and retention open. |
| P1 | Current-policy questions ranked future terms. | retrieval.ts filters clearly inactive terms. Remaining conflicts and generated claims need evaluation. |
| P1 | No hosted identity, restore, migration window, monitoring or cost evidence. | Block release pending isolated staging acceptance. |
| P2 | Advisory and lint debt. | 18 moderate, 3 low advisories and 1,931 warnings. Review by exposure without suppressing checks. |


## Phase 1 • December 22

| Priority | Evidence and root cause | Implementation and verification | Status |
| --- | --- | --- | --- |
| P1 | Old intelligence approval could override archive state in records/convert-document.ts | Recheck the current workflow, nested approval and organization. PGlite and conversion tests reject archived sources. | Locally verified |
| P1 | Conversion and suggestions independently scheduled the same payment | Reuse deadline IDs, check existing occurrences, guard inactive records, query scoped linked dates in reminders/ai-suggestions.ts. Conversion and reminder-deadlines tests cover legacy IDs and paid bills. | Local tests passed. Verify concurrent cross-path creation |
| P1 | records/schemas.ts silently assigned USD | Require explicit denomination. personal-records tests exercise missing currency. | Local tests passed. Float precision open |
| P1 | UTC rollover disagreed with profile dates | reminders/calendar.ts and scheduler.ts use account days. Test DST, UTC offsets and fallback. | Partial. Legacy midnight ambiguity and remaining UI checks open |
| P2 | Chromium startup intermittently locked DevToolsActivePort | phase-zero-browser.mjs retries EBUSY while the child is live. | Verified in local replay verify-25172 |

## Historical records

P0 blocks a core workflow. P1 is a major reliability, correctness, or release risk. P2 is quality debt or a narrower regression. Loop 0 observations are historical. Current dispositions follow the table.

| Priority | Finding | Evidence and follow-through |
| --- | --- | --- |
| P0 | Registered document workers can acknowledge processing without doing it | `api/inngest/route.ts` registers the whole barrel. `lib/inngest/functions/index.ts` returns completion for full processing and analysis without dispatching the real workers. Its basic and vector event names differ from the active producers. Both registrations and producers were checked. Real-worker tests import the worker modules directly. Loop 1 should wire explicit real registrations and test producer-to-registration contracts. Live delivery is UNVERIFIED. |
| P1 | Valid text PDF with object streams failed local extraction | The one-page `pdf-lib` fixture reloads successfully in `pdf-lib`. The server parser returned `pdf-parse-failed`, empty text and `needsVisionOcr: true` with OCR providers disabled. The same invoice saved without object streams parsed successfully. Establish parser compatibility using both fixtures in Loop 1. |
| P1 | Missing persistence can appear successful | `src/lib/db.ts` can substitute a mock on missing configuration, constructor failure, or an absent model delegate. Its write mocks do not persist payloads. The public health handler treats any resolved `$queryRaw` as healthy, which includes the mock implementation. Confirm production startup and readiness fail closed in Loop 1. Source finding. |
| P1 | Invalid Clerk configuration can activate stubs in production builds | `next.config.mjs` aliases Clerk for both bundlers when keys fail local shape checks. The stub matcher and protection have no enforcement behavior. Handler protections are separate. Validate production fail-closed behavior and isolate stubs to explicit development/test use. Source finding. |
| P1 | Records and dashboard can hide failures as empty data | `/api/v1/records/summary` intentionally returns an unauthenticated empty envelope and also substitutes empty values for authenticated query errors. Dashboard overview contains related fallback behavior. Differentiate signed-out, genuinely empty, and degraded data in Loop 1. Signed-out response observed, authenticated failure behavior source-inspected. |
| P1 | Docling page image contract mismatch | `DoclingProcessor.extractPageImages()` posts to `/extract-images`. `services/docling-api/main.py` exposes `/extract-page-images`. Verify the caller and worker contract before altering OCR behavior. Worker runtime is UNVERIFIED because `docling` was absent. |
| P1 | Database and production configuration are not fully validated | Prisma expects `DIRECT_URL`. `.env.example` and deployment docs describe `DIRECT_DB_URL`, and the production validator does not cover the direct URL. The local production validator rejected development Clerk keys. Live schema and production configuration are UNVERIFIED. |
| P1 | Generic and document-scoped file access need parity review | The generic storage download uses workspace path checks. The document download uses `canAccessDocument`. Compare intended object grants and viewer behavior across upload, download, delete, share, preview, export, and account cleanup. Live object-level authorization is UNVERIFIED. |
| P1 | Full-tree TypeScript errors and coverage gaps | `type-check:all` fails on missing Lexical packages, legacy interfaces, and test types. Build type-check passes with exclusions. Jest matches only files under `tests/` ending in `.test.ts`, and the default Node regression script omits two files that passed when run explicitly. No browser E2E harness is configured in the repository. |
| P1 | Public privacy and encryption claims need evidence | Landing promises include encryption, strict isolation, and zero third-party model training. The repo has multiple provider and storage paths. Validate data flow, actual provider configuration and retention, and claim wording before release. See the public screenshots. |
| P2 | Local IP origin can loop Clerk rewrites | The `127.0.0.1` launch returned 500 after about 30 seconds in dev and timed out on selected production routes. The same app with development keys and a consistent `localhost` binding returned public HTML and blocked signed-out pages. Deployment-origin behavior is UNVERIFIED. |
| P2 | Social image and sign-in branding | The landing metadata references `/og-image.png`, which returned 404 and has no matching public file. Live sign-in shows the provider title “My Application” in the configured Clerk development instance. |
| P2 | Performance investigation candidates | The records page has the largest measured initial JS set among the sampled production pages. Its API reads multiple lists and aggregates parts in JavaScript. The configured remote SELECT probe took about 3 seconds per warm call. See [baseline conditions](PERFORMANCE.md) before attributing latency to any specific layer. |
| P2 | Legacy code and dependency candidates | Lexical blocks/editor tree is excluded from build type-check. Its `editor-x` reference from `official-plate-ai-editor.tsx` must be traced to a user entry point. `experimental-canvas-preview.tsx`, `api/inngest/route.ts.backup`, obsolete government opportunity branches, and overlapping parser/editor clients are candidates for an import and runtime reachability audit. SAM.gov compatibility workers are registered stubs. Nothing was deleted. |

## Loop 1 dispositions

| Finding | State and evidence |
| --- | --- |
| P0 migration drift, found during the isolated worker run | Fixed and verified locally. Prisma failed to create a document after the original migrations because `assetId` was missing. The schema diff also found six missing model tables, two relationship tables, and missing document categories. The new additive migration replayed cleanly and produced an empty Prisma diff. The regression no longer creates substitute tables. Hosted schema and migration application are UNVERIFIED. |
| P0 job registration and false queue acknowledgments | Fixed. `/api/inngest` registers seven real workers. Its SDK introspection reported nine entries including failure handlers. A local event ran the basic worker and persisted completion in PostgreSQL. Producer failure and stale-run guards passed in isolated tests. Hosted queue delivery, model-assisted processing and live vectorization are UNVERIFIED. |
| P1 PDF compatibility and Docling client mismatch | Fixed locally. The old parser handles native `Uint8Array` stream slicing correctly with both synthetic PDF layouts. Docling client contract is tested against the worker's route and multipart fields. Live Docling execution remains UNVERIFIED. |
| P1 production persistence, readiness and authentication fallbacks | Fixed and verified locally. Removed the Prisma mock. Health checks validate the query result and the live local endpoint changed from 200 to 503 on DB shutdown. Production config rejects missing Clerk keys. Database naming now matches Prisma. Production Clerk configuration remains UNVERIFIED. |
| P1 workspace summaries | Fixed. Query errors return 503 with generic responses. The affected UI displays retry feedback. Signed-out empty responses and genuine zero subscription totals have regression tests. Dashboard cache entries are scoped by Clerk user. Signed-in browser feedback is UNVERIFIED. |
| P1 generic storage scope and trust language | Restricted generic routes to existing attachment path formats and prevented viewer uploads/deletes. Verified stored and foreign path scope in isolated tests. Removed blanket pre-storage encryption and provider-training claims from key surfaces. Live storage and provider retention remain UNVERIFIED. |
| P1 full-tree type debt and E2E coverage | Open. Full-tree type-check still fails in legacy components and test code. Production build type-check is a separate gate. Provider-backed and signed-in browser coverage require isolated service credentials. |
| P2 runtime origin, social image and remaining legacy surfaces | Open. Use the observed working local `localhost` origin. The social image and full visual refresh belong to the design work. Other legacy modules require reachability checks before removal. |

Loop 2 resolved a horizontal overflow in the existing showcase tabs at tablet widths and improved dark-mode contrast on its two light swatch containers. The visible archive states passed browser checks. Final product layouts and full accessibility checks remain open for the upcoming screen work.

## Loop 3 dispositions

| Priority | Finding | Outcome |
| --- | --- | --- |
| P1 | Closed compact navigation and assistant history could expose off-screen controls to keyboard focus. | Replaced both with modal sheets. Chromium verified Escape and focus restoration. |
| P1 | An older global-search response could replace newer results. | Debounced fetches now cancel and results are matched to the current term. Search status differentiates waiting, results and an unavailable API. |
| P2 | Document review actions exceeded the viewport at 390 px. | Fixed action wrapping and rechecked the detail page in Chromium. |
| P2 | Vault text preview depended on an extracted-text field absent from list responses. | Quick preview now reads text from the authorized detail endpoint when needed. Browser verified extracted text for a synthetic document. |
| P2 | Workspace assistive technology, provider-backed flows and other browser engines. | Manual screen-reader, non-Chromium, hosted Clerk, billing, storage and model-assisted workflows remain UNVERIFIED. |
| P2 | Intermittent failure in the settings encryption tampering test. | Fixed the test fixture so it always changes the first digit. The full Jest suite passed after the correction. |

## Loop 4 dispositions

| Priority | Finding | Outcome |
| --- | --- | --- |
| P1 | Explicit document conversion could commit a warranty or asset before a later operation failed. | Fixed in the conversion service. An isolated HTTP request with a missing asset receipt link left zero new warranty, asset and reminder rows. A valid request committed all linked rows. |
| P2 | Revision append assumed a populated `revisions` array. | Fixed. The prior API path now appends to legacy empty JSON, preserves metadata and reports malformed input or a concurrent write explicitly. |
| P2 | Extraction could display an unmatched provider quote as a source. | Fixed. Text attribution requires a literal match or a source excerpt around the literal value. Missing verified text returns null. |
| P2 | Broader legacy editor and provider removal candidate. | BLOCKED by automatic review for the 282-file bulk operation. Import reachability alone could not supply enough evidence for that deletion. Six individually verified files were removed. The other candidates need reviewed scope and explicit approval for broad deletion. |
| P2 | Bun frozen lock validation. | Existing `bun.lock` pins `eslint-config-next` 16.4.6 while the manifest specifies 16.3.8. Bun's frozen check remains failed on this mismatch. Isolated npm lock validation passed with exact lock parity. |

## Loop 5 dispositions

| Priority | Finding | Outcome |
| --- | --- | --- |
| P1 | Ambiguous database error while two captures competed for the same file. | Inbox upload checks whether its private object belongs to the stored document before cleaning up. Identical requests can reopen the existing row. A connection failure that prevents confirmation returns a retry message and preserves the file. |
| P2 | Local fixture returned a browser assertion mismatch for a foreign original download. | The existing download route returns 403. The Inbox API returns 404 for foreign documents. Both denials were checked. |
| P1 | Webpack broke Tesseract's worker path and standalone tracing omitted its WASM files. | Loading Tesseract as an external Node package restores the worker path. Scoped tracing includes ship its WASM files. A local PNG went through the Inbox OCR worker, and the standalone package read another synthetic PNG. Hosted vision and storage remain UNVERIFIED. |
| P2 | Receipt dates and scan-only fields were missing from review. | Source-backed receipt dates can prefill the expense date when no due date is present. Reminder evidence follows the selected date. The scan-only view shows visually extracted values as unverified and leaves uncited suggestions for manual entry. |

## Loop 6 dispositions

| Priority | Finding | Outcome |
| --- | --- | --- |
| P2 | The existing document creation endpoint rejects newer vault categories at its inner request parser. | A synthetic request with a supported vault category returned 500. Creating the document as `OTHER` and changing its category through the standard metadata endpoint succeeded. This pre-existing create path is outside the graph changes. Existing documents in those categories can be linked. |
| P2 | Windows held the workspace Prisma engine DLL open. | Root client generation returned `EPERM`. Generation, application runtime, type checking and production build used an isolated copy of the repository and local dependencies. The root engine was left in place. |
| P2 | Hosted graph integration and rollout. | Migration replay and access isolation passed locally. Hosted deployment and migration state remain **UNVERIFIED**. |

## Loop 7 dispositions

| Priority | Finding | Outcome |
| --- | --- | --- |
| P2 | Source completeness varies with document layout and extraction. | The view identifies limited text and omits single-sided differences in that state. Extracted-text evidence has no PDF page reference. Representative multi-column and scan-only workflows remain **UNVERIFIED**. |
| P2 | Hosted comparison rollout. | The private migration and role checks passed in isolated PostgreSQL. Hosted migration, storage and identity remain **UNVERIFIED**. |

## Loop 8 dispositions

| Priority | Finding | Outcome |
| --- | --- | --- |
| P1 | Native vault documents flatten line breaks in their indexed text. | The detector now extracts visible text from stored sections for these documents. Literal term matching remains limited to supported labels and ISO dates. |
| P2 | Policy coverage and recurring billing lack definitive account and coverage identifiers. | Candidate matches provide evidence and require human review. The rules exclude unrelated currencies, nonmatching payment dates and policies linked to different assets. |
| P2 | Hosted scheduled execution and broader language support. | Registration is exercised using a local Inngest event. Hosted cron, production scan throughput and representative document language remain **UNVERIFIED**. |

## Loop 9 dispositions

| Priority | Finding | Outcome |
| --- | --- | --- |
| P1 | Passing an undefined ID key changed the legacy reminder creation call shape. | The existing Prisma-generated ID path omits the field. Action follow-ups use a scoped deterministic ID. |
| P2 | Recurring completion advances the schedule and can create another reminder. | Action Center opens the existing recurring reminder workflow for completion. Inline undo is available for the verified reversible decisions. |
| P2 | Hosted data, authorization and delivery. | The Action Center migration and application passed isolated checks. Hosted rollout and existing reminder delivery remain **UNVERIFIED**. |

## Loop 10 dispositions

| Priority | Finding | Outcome |
| --- | --- | --- |
| P1 | Completed review could carry forward after the linked documents changed. | Manual review verifies the current document fingerprint. Changed evidence reopens review and dependent arrangements. |
| P2 | Expiry statements depend on the readability of the stored record. | A single supported ISO date can supply a literal excerpt. Same-day or ambiguous expiry prompts review. Representative images, layouts and other date formats remain **UNVERIFIED**. |
| P2 | Hosted readiness rollout. | Local migration and authorization checks passed in isolation. Hosted migration, authentication and storage remain **UNVERIFIED**. |

## Loop 11 dispositions

| Priority | Finding | Outcome |
| --- | --- | --- |
| P1 | Visually masking an original could retain file layers or metadata. | The redacted representation is a reviewed plain-text copy built from ranges bound to the recorded text. The archive carries the original only when explicitly selected as such. |
| P2 | A source may lack a usable recorded text snapshot. | Text-copy preview requires a nonempty snapshot within the size limit. Image or layout-preserving redaction and extraction coverage across formats remain **UNVERIFIED** for this workflow. |
| P2 | Hosted evidence rollout. | Hosted migration, authentication and binary storage delivery remain **UNVERIFIED**. |

## Loop 12 dispositions

| Priority | Finding | Outcome |
| --- | --- | --- |
| P1 | Policy review could only create a vehicle and comparison required manual discovery. | An exact recorded vehicle identifier can propose a unique existing asset. Policy identity and effective dates propose an earlier or newer version. User confirmation owns the writes. |
| P1 | Known editions could generate a duplicate-coverage finding and projections could show stale decisions. | Distinct policies supply overlap evidence. Integrated mutations invalidate dependent client reads. Inbox displays live graph edges after confirmation. |
| P2 | Unstructured renewals and hosted synchronization. | Version suggestions require supported recorded fields, within the bounded candidate window. Representative scanned policy layouts, hosted queue delivery and production throughput remain **UNVERIFIED**. |

## Loop 13 dispositions

| Priority | Finding | Outcome |
| --- | --- | --- |
| P1 | Secondary pages fetched the full dashboard and Overview materialized each eligible bill. | A scoped navigation read retrieves storage and upcoming alerts. Overview reads database aggregates. |
| P2 | Initial Records and Inbox surfaces included optional controls and inactive panels. | Deferred tab panels, conversion and file viewer loading. Build measurements include the added chunk requests and shared-shell overhead. |
| P2 | Structured extraction repeatedly normalized the source snapshot. | The extractor now reuses per-call work. Hosted model calls, token use, OCR latency, and real-user Core Web Vitals remain **UNVERIFIED**. |

## Loop 14 dispositions

| Priority | Finding | Outcome |
| --- | --- | --- |
| P0 | Next.js 16.3.8 appeared as a critical package finding. | Pinned Next.js and its ESLint config to 16.4.6. Updated npm and Bun locks. Production audit returned zero critical package findings. [Next.js advisory](https://github.com/advisories/GHSA-2464-fhr4-w9xw). |
| P1 | Ten high-severity npm findings remain. | Affected entries are `zod`, `openai`, `inngest`, `prisma`, `@prisma/config`, `effect`, `deepmerge-ts`, `uploadthing`, `@uploadthing/react` and `@uploadthing/shared`. Remaining audit totals are 13 moderate and four low. Plan upgrades against the OpenAI, Zod, Prisma, queue and upload compatibility suites. [Zod advisory](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5). |
| P1 | Hosted privacy and failure behavior is **UNVERIFIED**. | Synthetic identities, private local files and unavailable provider branches were exercised. Hosted Clerk, Supabase bucket access and cleanup, model output under untrusted source content, provider-side throttling, distributed limits across instances, production secret configuration, and retention claims require separate evidence. |
| P2 | Bun frozen validation previously failed. | Bun 1.4.4 accepted the synchronized lockfile with `--lockfile-only --frozen-lockfile --ignore-scripts`. |
| P2 | The expanded suites show failures in the standalone checkpoint. | The Loop 14 snapshot had the same 29 Jest failures as `47463ac` and nine of its ten regression failures. All 239 Jest tests and 23 regressions passed in the working tree with existing edits applied. See the [checkpoint recheck](VERIFICATION.md#loop-14-checkpoint-recheck). |

## Loop 15 dispositions

| Priority | Finding | Outcome |
| --- | --- | --- |
| P1 | Standalone checkout failed the expanded Jest and Node suites. | Included the pending fixes reproduced by isolated tests for processing concurrency, usage and billing periods, encryption, response validation, alerting and scope enforcement. The normal Jest and Node regression commands both pass in the isolated Loop 15 checkout. |
| P1 | Production npm audit still reports high-severity package findings. | A refreshed scan returned zero critical, 12 high, 20 moderate and five low findings. The high entries listed in Loop 14 remain and now include `systeminformation` and `undici`. Dependency upgrades and hosted compatibility checks remain open. |
| P2 | Review form controls and dashboard links lacked accessible names, and some text fell below AA contrast. | Added names and label associations, changed secondary text to full-opacity tokens and made reminder links visible on touch and keyboard layouts. [Visual checks](VERIFICATION.md#loop-15-comprehensive-testing--final-visual-refinement). |
| P2 | The signed-out landing header overflowed at 320 px and the profile loading branch masked the signed-out prompt. | Allowed the public header to reflow, used the archive palette and added a skip target. Profile loading now depends on the signed-in state once Clerk has loaded. |
| P2 | Additional legacy source tests and full-tree TypeScript remain open. | The separate `src/` Jest run reproduced the same 23 baseline failures in the AI service manager and file-processing adapter suites. Full-tree TypeScript still reports legacy component and fixture diagnostics. The build-scope check and standard test commands pass. |

## Earlier release dispositions

| Priority | Finding | Outcome |
| --- | --- | --- |
| P0 | Audit reads, vector search and global administration had inconsistent tenant boundaries. | Bound audit detail, correlation and export to the active local account and organization. Required the trusted workspace for vector retrieval and the platform allowlist for global operations. Targeted tests and isolated runtime checks passed. |
| P1 | Archiving could leave prior share state or restore inaccessible, and folder moves could create a cycle. | Scoped restore keeps old shares revoked and deleted documents out of server-rendered detail. The local fixture recovered a document and rejected a folder move into its descendant. Concurrent folder moves remain **UNVERIFIED**. |
| P1 | Hosted release evidence remains missing. | Staging Clerk, private Supabase storage, signed queue delivery, database migration status and restore, and production provider behavior remain **UNVERIFIED**. Record evidence using an isolated staging environment before rollout. |
| P1 | High-severity dependency findings remain. | The refreshed npm audit reported 12 high and zero critical findings on the unchanged lockfile. Review and test the affected runtime dependencies before rollout. |
| P2 | Legacy source checks remain open. | Full-tree TypeScript reported 1,284 diagnostics. The separate Jest suite reproduced 23 failures. The required build-scope gate and 247 standard Jest tests passed. |

## December 4, 2026 feature failures

| Priority | Finding | Outcome |
| --- | --- | --- |
| P1 | Connections, Action Center, Life Readiness and Evidence Packs failed against the database reached by the local app. | Reconciled the tracked baseline, applied six feature migrations and recorded all 14 in Prisma. Restored row-level security, removed browser-role privileges and verified live service reads. Signed-in browser replay remains **UNVERIFIED**. |
| P1 | The local checkout used older installed dependencies and stale generated types. | Installed the locked Next.js 16.4.6 packages, regenerated Prisma and route types, and restarted the local development server. Build-scope TypeScript passed. |
| P2 | Three legacy document associations reference missing documents. | One dangling link each in the personal bill, personal subscription and warranty tables was preserved. The three foreign keys now enforce new writes. Existing-row validation remains open. |

## December 18, 2026 release fixes

Seven reported problems have local fixes and isolated checks. See [release evidence](VERIFICATION.md#december-18-2026-release-fixes). Production readiness remains blocked. The summary counted eight blockers but identified only seven. The additional blocker and remaining high-priority and improvement items need the detailed audit. Existing identities and data already removed before this change cannot be recovered by cancelling a request. Review legacy deletion records before enabling purge jobs. No hosted data was migrated.
