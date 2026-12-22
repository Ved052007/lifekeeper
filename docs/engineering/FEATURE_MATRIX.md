# Feature matrix

**Observed** means a real signed-out runtime response or a browser render. **Isolated** means automated checks using embedded PostgreSQL or mocked integrations. **Source** means a path was read. **UNVERIFIED** flags missing end-to-end evidence. A listed route is not proof of a working feature.

| Capability | Entry point and baseline evidence | Status |
| --- | --- | --- |
| Landing and auth screens | `/` at desktop and mobile, `/sign-in` desktop. Clerk sign-in form rendered. | Observed. Sign-up, account provisioning and session refresh are UNVERIFIED live. |
| Protected workspace | `/dashboard`, `/documents`, `/records`, `/reminders`, `/chat`, `/settings` returned signed-out redirects. `/assistant` and `/overview` redirect to canonical routes. | Observed route gates. Signed-in application use is UNVERIFIED. |
| Vault, folders, preview and sharing | `/documents`, `/documents/[id]`, `/documents/folder/[folderId]`, `/shared/[token]` and corresponding APIs. Tests cover document operations, ownership, share rules, attachments and storage contracts. | Isolated. Signed-out API 401 observed. Live CRUD, uploads, preview, share and revocation are UNVERIFIED. |
| Document processing and review | Vault review UI and `/api/v1/documents/[id]/intelligence/*`. Verified PDF extraction and heuristics on one fixture, failure on another. Intake has format validation, current processing state, structured analysis and approval/conversion services. | Partial. Registered async handlers are incomplete. Live OCR, job delivery, model extraction and review-to-persistence are UNVERIFIED. |
| Records | `/records`, `/subscriptions`, `/api/v1/records/*`. Assets, bills, warranties, subscriptions and important dates exist. Record and linked-document persistence are tested in isolation. | Isolated. Signed-out summary observed. Signed-in create/edit/delete and currency calculations on representative data are UNVERIFIED live. |
| Reminders, dates and notifications | `/reminders` offers calendar/timeline, completion, snooze, suggestions and preferences. APIs and service tests cover state and delivery contracts. | Isolated. Signed-out API 401 observed. Live reminder dispatch and notification delivery are UNVERIFIED. |
| Search and saved searches | Header command search, `/api/v1/search/{global,similarity}`, `/api/v1/saved-searches`, vector routes. Tenant/cache contracts have isolated tests. | Isolated. Signed-out global search 401 observed. Live retrieval and saved search navigation are UNVERIFIED. |
| Assistant, document chat and editor | `/chat`, assistant/document-chat routes, conversation APIs, and Plate editor. Tests cover assistant tools, route authorization, streaming and conversation contracts. | Isolated. External inference, citations and retrieval, editor editing and signed-in history are UNVERIFIED live. |
| Settings, profile and onboarding | `/settings`, `/profile`, `/onboarding`, settings/profile APIs. Tests cover provisioning, settings encryption and profile persistence contracts. | Isolated. Live signed-in onboarding and provider setup are UNVERIFIED. |
| Pricing, billing and usage | `/billing`, pricing APIs, checkout and Stripe webhooks. Pricing plans returned 200. Tests cover usage limits, billing periods and webhook leases. | Observed pricing route. Checkout, portal and real webhook processing are UNVERIFIED. |
| Audit, admin and account lifecycle | `/logs`, `/dashboard/ai-analytics`, audit/admin/account APIs plus cron. Isolated audit, platform-admin and deletion tests pass. | Isolated. Live admin controls, audit export, account export and purge are UNVERIFIED. |
| Health and workers | `/api/v1/health` returned 503 in the sandboxed Next process. Separate remote read-only probe passed with approved access. `/api/inngest` returned 200. | Partial. Live migrations, Inngest job execution, Docling runtime, Stripe, private storage and vector service readiness are UNVERIFIED. |
| Component showcase | `/components-showcase` rendered a fixture UI in headless Chromium. | Observed visual baseline. Protected page visuals are UNVERIFIED. |
| Smart Inbox and Connected Life Graph | `/documents/inbox` and `/records/connections`. See the Loop 5 and Loop 6 verification entries below. | Verified with isolated local workflows. Hosted services remain UNVERIFIED. |
| Change Impact Intelligence | Existing revision metadata is available. | NOT STARTED for Loop 7. |
| Opportunity and risk detection, Intelligent Action Center | Reminders and dashboard provide partial primitives. New insight and action models/workspaces are planned. | NOT STARTED for Loops 8–9. |
| Life Readiness Simulator, Claim & Evidence Pack Generator | Existing records, document links and account export are foundations. No matching event/evidence workflow was found. | NOT STARTED for Loops 10–11. |

## Loop 1 verification updates

- Document processing is **verified locally** for the registered basic job with a real Next endpoint, Inngest dev server and PostgreSQL persistence. Both synthetic PDF layouts passed. Provider-backed full analysis, vectorization, Docling and live dispatch are **UNVERIFIED**.
- Replayed schema now supports Prisma document and personal-record operations directly. The Node relational test replays SQL as written and verifies record links and browser-role denial. Hosted migration state is **UNVERIFIED**.
- Health returned 200 against isolated PostgreSQL and 503 after shutdown. Signed-out vault API returned 401. Summary success, signed-out data and upstream failures are covered by isolated route tests. Authenticated browser workflows remain **UNVERIFIED**.

## Loop 2 verification update

- The archive design system preview at `/components-showcase` is **verified** with synthetic data in Chromium. Search, status filters, evidence disclosure, selection, light/dark themes and the mobile inspector were exercised. Adoption in actual signed-in screen layouts is scheduled for Loop 3.

## Loop 3 verification update

- Workspace, records, subscriptions, document detail, reminders, assistant, settings and onboarding rendered in Chromium against a synthetic identity and isolated migrated database. Browser actions included workspace navigation, global search and authorized text preview, vault view switching, record tab navigation, calendar day selection, timeline, conversation history and theme switching.
- Synthetic reminder and asset creation returned HTTP 201 through the application APIs. Search returned the seeded document, and its extracted text opened in the quick preview. This evidence covers local persistence and the supported reads. Provider-backed processing, streaming answers and private object delivery remain **UNVERIFIED** in this loop.
- Public sign-in and sign-up rendered Clerk forms without credentials being entered. Hosted session establishment, provisioning, invitation and recovery are **UNVERIFIED**.

## Loop 4 verification update

- Existing document intelligence, approval and explicit conversion API routes ran in a local Next instance backed by migrated PostgreSQL fixtures. Verified prior approval is required. Verified an invalid link rolled back writes, then confirmed the successful asset, warranty, reminder and linked document state in Prisma.
- Existing document revision endpoints now normalize legacy empty metadata and append ordered entries. The tracked tests cover source text offsets, literal citation verification, legacy revision data and the scoped missing-document outcome.
- Comparison snapshots, a general relationship graph and a durable insight or action store remain **NOT STARTED**.

## Loop 5 verification update

- The Universal Smart Inbox supports capture, queued processing, source preview, suggested values, editable confirmation and rejection. An isolated Chromium run used a synthetic purchase invoice and confirmed linked records.
- The local API verification checked an exact duplicate, stale confirmation, repeat acceptance, an unreadable file, a fresh retry run, rejection with original retained, and workspace and viewer authorization. The warranty deadline was derived from the fixture purchase date and warranty duration.
- The closeout verified a TXT receipt with a suggested expense date and linked paid expense, a DOCX agreement with a source-backed renewal date, and a PNG receipt screenshot with local Tesseract OCR. All three originals downloaded byte-for-byte. A browser fixture verified the scan-only review state.
- Hosted Clerk, Supabase, Inngest, and vision providers remain **UNVERIFIED** for this workflow.

## Loop 6 verification update

- The Connected Life Graph links an existing asset to an invoice, policy, service document, expense, subscription and renewal reminder. Named people, events and evidence collections can be connected. The local vehicle fixture verified reverse navigation, confirmation, type changes, removal after reload and opening exact native records.
- Isolated PostgreSQL and HTTP checks covered workspace scope, read-only roles, removed or deleted sources, duplicate saves, reference retries and invalid relationship types. Hosted migration and access are **UNVERIFIED**.

## Loop 7 verification update

- **PASSED locally** for comparison of two vault versions. The motor policy fixture found four seeded changes and matched three equivalent entries. Both pages displayed literal evidence. Saving and reopening history passed in Chromium. The linked bill and both originals were preserved.
- The matching rules cover common labels and clauses found in insurance, rental, employment, bill, subscription and warranty documents. A mixed agreement fixture exercised additional categories. Representative layouts for all six document types and scan-only page attribution remain **UNVERIFIED**.

## Loop 8 verification update

- Record insights detects expiring warranties, cancellation dates, recurring expense increases, possible duplicate charges, potential overlapping benefits, missing receipts, conflicting expiry dates, deadline clusters, expiry before linked events, and open overdue reminders.
- Findings include linked evidence and suggested next steps. Acknowledge, dismiss, snooze for seven days, resolve and reopen are workspace-scoped decisions. Scheduled registration and on-demand reads deduplicate equivalent findings. Hosted scheduling and representative document phrasing remain **UNVERIFIED**.

## Loop 9 verification update

- Action Center combines reminders, risk and opportunity findings, Inbox reviews, comparisons and upcoming renewals. The weekly briefing uses the active deduplicated sources.
- Source-linked actions support investigation, completion, snoozing, dismissal, reopening and dated follow-ups. Conflict evidence links to the affected records and the action clears when a verified source correction removes the discrepancy.

## Loop 10 verification update

- Readiness supports travel, moving, purchase, vehicle, claim and custom preparation plans. Events reuse the Connection graph. The timeline shows recorded dates and suggested steps with dependencies.
- A proposed date updates expiry checks, reminder timing, suggested dates and open costs due by the target. The saved date and completion decisions use explicit writes. Expenses use their recorded currency.
- Real-world compliance and eligibility determinations are outside the calculator. Broader layouts and date formats remain **UNVERIFIED**.

## Loop 11 verification update

- Evidence Packs supports warranty, insurance, dispute, rental and custom cases. A case connects existing records, suggests documents from those links, and tracks selected evidence against a case-specific checklist.
- A case can retain an editable overview, dated entries, notes and a communication draft. ZIP export distinguishes selected originals, reviewed text copies and the generated checklist. Redaction revisions fail closed when recorded text changes.

## Loop 12 integration update

- An Inbox insurance review can propose an existing vehicle, a recorded expiry reminder and possible versions. Confirmed links use the graph and selected reminders use native reminder records. Version history uses explicit saves.
- Action Center reflects approved Inbox reviews, saved comparisons and active record insights. A native reminder edit refreshes the expiry finding and linked readiness report. Evidence Packs uses authorized graph context. Global search opens the new workspaces.

## Loop 13 performance update

- Overview and workspace navigation share storage and alert calculations. Overview aggregates upcoming bills in the database. Other routes request the smaller navigation response.
- Records defers inactive panels and the conversion dialog. Inbox defers the optional file viewer. Extraction reuses verification work within a document and retains the same literal evidence contract.

## Loop 14 security and reliability update

- Workspace originals and generic attachments use scoped storage paths. Viewer mutation, cross-workspace attachment access and unauthorized exports are denied. The original download and Evidence Pack export preserve their established entry points.
- Vault chat selects active recorded evidence on the server. Client instructions and attached bytes stay out of that request. The generation paths receive a cancellation signal. Hosted retrieval and model behavior remain **UNVERIFIED**.

## Loop 15 testing and visual update

- The local policy fixture exercised capture, review and confirmation, document versions, Action Center, reminder edits, readiness, graph context and evidence again. Worker deduplication and failed processing recovery passed.
- The Vault detail and its review form, the populated dashboard and the assistant were checked in Chromium with synthetic data. The browser checks cover labels, focus, reflow and selected visual states. Hosted account, payment and model workflows remain **UNVERIFIED**. [Results](VERIFICATION.md#loop-15-comprehensive-testing--final-visual-refinement).

## Earlier release independently rechecked features

- The release candidate replayed the policy from capture through confirmed links, comparison history, native reminders, readiness and evidence. The same app routes exercised unavailable providers, duplicate and failed jobs, and generic database interruption responses.
- Audit detail, correlation and export were checked against two synthetic workspaces. Platform operations denied ordinary accounts. Archive restore, share revocation and the descendant-move check passed in the migrated database fixture.
- The standalone build rendered the public landing and enforced signed-out boundaries. The [final feature audit](FINAL_AUDIT.md#verified-functionality) records local coverage and hosted gaps.
