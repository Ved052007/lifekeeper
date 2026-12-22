# Lifekeeper

**December 22 release review** · [Current evidence and remaining gates](docs/engineering/FINAL_AUDIT.md) · [Retrieval results](docs/engineering/RETRIEVAL_EVAL.md)

For verification, start with a clean source copy including untracked implementation files and excluding all dotenv files. Existing localhost and preview settings can connect to live Supabase. Use a disposable database, synthetic identities, private fixture storage and provider doubles. Follow the [isolated verification steps](HANDOFF.md) and [deployment checklist](docs/DEPLOYMENT.md).

The reminder list uses the viewer’s profile timezone for calendar deadlines and falls back to UTC. Scheduled notifications use the recipient’s timezone. Midnight UTC still represents an all-day date, including legacy values that may have meant an exact instant. Other timestamps retain instant comparisons. Document review can create separate payment, renewal and expiration alerts. Editing approved details leaves existing reminders unchanged. Resolve conflicting amounts before conversion. Bill, subscription and asset creation require an explicit three-letter currency code. Existing payment reminders survive conversion. Paid or cancelled bills do not schedule new payment alerts.

> **Your life, organized and understood.**  
> A private document vault, personal records organizer, deadline tracker, and grounded AI assistant in one place.

[![Next.js 16.4](https://img.shields.io/badge/Next.js-16.4-black?style=for-the-badge&logo=next.js)](https://nextjs.org/)
[![React 19](https://img.shields.io/badge/React-19-blue?style=for-the-badge&logo=react)](https://react.dev/)
[![TypeScript 5](https://img.shields.io/badge/TypeScript-5-blue?style=for-the-badge&logo=typescript)](https://www.typescriptlang.org/)
[![Prisma 6.19](https://img.shields.io/badge/Prisma-6.19-2D3748?style=for-the-badge&logo=prisma)](https://www.prisma.io/)
[![Supabase Storage](https://img.shields.io/badge/Supabase-Storage-3ECF8E?style=for-the-badge&logo=supabase)](https://supabase.com/)
[![Clerk Auth](https://img.shields.io/badge/Clerk-Auth-6C47FF?style=for-the-badge&logo=clerk)](https://clerk.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-green?style=for-the-badge)](LICENSE)

---

**Production release is blocked.** [Handoff and phase status](HANDOFF.md) · [Verification](docs/engineering/VERIFICATION.md) · [Open issues](docs/engineering/ISSUES.md). Local tests use synthetic services. Hosted identity, storage, background jobs, billing, delivery and recovery still need acceptance.

[Run locally](#run-locally) · [Reminders and billing](#reminders-and-billing) · [Before deploying](#before-deploying)

## What is Lifekeeper?

Important personal paperwork—insurance policies, medical lab reports, tax returns, warranties, property deeds, receipts, and recurring bills—usually ends up scattered across email attachments, download folders, and cloud drives.

**Lifekeeper** gives you one private workspace to store, understand, and act on everything you own and owe:

- **Store files in one private vault:** Upload single or multiple PDFs, photos, Word docs, spreadsheets, or notes into custom folders or Vault Root.
- **Read what's inside automatically:** Lifekeeper reads uploaded documents, extracts dates, amounts, providers, and policy/invoice numbers, and shows exact source snippets so you can review before saving changes.
- **Track bills, subscriptions, warranties & assets:** Keep structured personal records linked back to their original proof documents.
- **Review deadlines** — Turn extracted due dates and renewals into calendar reminders, check your daily **Needs attention** feed, and compare renewed policies side by side.
- **Ask questions across your vault:** Chat with the **AI Assistant** to find relevant excerpts and follow citations and confirmation cards before creating reminders.

---

## How to Use Lifekeeper (Step by Step)

### 1. Deposit One or Multiple Documents
- Click **Store New Document** in the sidebar (or **Upload** on `/dashboard` or `/documents`).
- Drag in one or multiple files at once (`PDF`, `JPG`, `PNG`, `DOCX`, `XLSX`, `CSV`, `TXT` up to 50 MB each).
- Pick a category—**Insurance**, **Health & Medical**, **Legal & Estate**, **Taxes & Finance**, **Family & Vital**, **Property & Vehicle**, **Warranties & Receipts**, **Employment**, **Miscellaneous**, or **Other**—and optionally choose a folder or add tags.
- Prefer an intake queue? Drop files into **Smart Inbox** (`/documents/inbox`) to deduplicate uploads by content hash and review everything before filing.

### 2. Preview, Review & Approve
- In **Documents** (`/documents`), click the **eye icon** on any card or row for **Quick Preview** (renders PDFs, images, or extracted text right in a modal).
- Click any document's **title** to open its full inspector (`/documents/[id]`), where you can view detected issuer/vendor, amounts, due/renewal/expiration dates, source citations, tags, and linked records.
- Click **Approve & Create Records** (or **Convert Approved Data**) to turn extracted information into linked Assets, Bills, Warranties, Subscriptions, or Reminders.

Check the dates and currency before approval. Document review can schedule separate payment, renewal and expiration reminders. A source link opens the extracted passage. A literal match does not guarantee a correct interpretation.

After approval, select **Edit document details**, correct the fields and choose **Save document details**. If the document changed elsewhere, reload before retrying. Update linked records and reminders separately.

### 3. Manage Records, Subscriptions & Reminders
- **Records (`/records`):** Track your **Assets**, **Bills**, **Warranties**, **Subscriptions**, and **Important Dates** with attached proof documents.
- **Subscriptions (`/subscriptions`):** Review monthly equivalents and annual commitments by currency. Totals count active recurring plans that have started. The next payment date is a schedule hint. No exchange rates are applied.
- **Reminders & Calendar (`/reminders`):** Switch between **Upcoming**, **Overdue**, **Completed**, and **Calendar** views, snooze or complete tasks, and inspect AI-suggested reminders.
- **Needs attention (`/records/actions`):** One daily queue surfacing urgent reminders, risk/price-hike insights (`/records/insights`), pending Inbox items, and upcoming renewals.

### 4. Connect, Prepare & Export Proof
- **Life Graph (`/records/connections`):** Link people, documents, assets, bills, and reminders together so related records stay connected.
- **Compare Versions (`/documents/compare`):** Compare an old policy or contract against a renewal to highlight changes in premiums, limits, dates, and terms.
- **Life Readiness (`/records/readiness`):** Simulate preparation checklists for travel, moving, vehicle renewals, or major purchases.
- **Evidence Packs (`/records/evidence-packs`):** Bundle documents for insurance claims or disputes, redact sensitive strings in text copies while keeping originals untouched, and export a checksum-verified ZIP archive.

### 5. Ask the AI Assistant (`/chat`) & Search Anywhere (`Ctrl+K` / `⌘K`)
- Press **`Ctrl+K`** (or **`⌘K`** on Mac) from any screen to search across documents and personal records.
- Open **Assistant** (`/chat`) to look for records and document excerpts. Try the following requests.
  - *"Summarise all my insurance policies."* (Matches extracted policy text and classifications even if a file was named `abc.pdf` or filed under **Other**.)
  - *"How many uploaded documents are subscriptions?"*
  - *"Find all bill due dates in Vault Root and add them to reminders."* (Discovers due dates across random-named files and shows an interactive confirmation card before saving reminders.)

For a single reminder, give one date such as `2027-03-15`. Relative dates like “tomorrow” require a saved time zone. The assistant asks for clarification when the date is ambiguous. Check the proposed day before confirming.

### Sharing, exports and account deletion

- **Sharing** — Archiving a document revokes public links. Restoring it keeps those links disabled. Create a new link to share it again.
- **Account export** — JSON includes document details, extracted text, folders, linked records, comparisons, evidence packs and readiness plans. Personal searches, profiles and conversations are scoped to the requester. The export omits original file bytes, storage paths and sharing credentials. Download original files separately.
- **Account deletion** — Owners can cancel in **Profile** before the deadline. The default grace period is 30 days. Sign-in, data access and billing remain active during this time. Cancel renewals separately in **Billing**.

---

## Workspace Map

| Section | Route | Purpose |
| :--- | :--- | :--- |
| **Overview** | [`/dashboard`](src/app/dashboard/page.tsx) | Workspace totals, vault storage meter, recent uploads, and upcoming items |
| **Needs attention** | [`/records/actions`](src/app/records/actions/page.tsx) | Daily priority queue with snooze, resolve, and undo |
| **Documents** | [`/documents`](src/app/documents/page.tsx) | Multi-file upload, folders, category/tag filters, search, Quick Preview, and detail inspector |
| **Smart Inbox** | [`/documents/inbox`](src/app/documents/inbox/page.tsx) | Content-deduplicated intake queue with extraction review |
| **Compare Versions** | [`/documents/compare`](src/app/documents/compare/page.tsx) | Side-by-side policy and contract diff viewer |
| **Personal Records** | [`/records`](src/app/records/page.tsx) | Assets, Bills, Warranties, Subscriptions, and Important Dates |
| **Life Graph** | [`/records/connections`](src/app/records/connections/page.tsx) | Interactive typed links across documents and records |
| **Insights** | [`/records/insights`](src/app/records/insights/page.tsx) | Expirations, price hikes, duplicates, and conflicting-date alerts |
| **Life Readiness** | [`/records/readiness`](src/app/records/readiness/page.tsx) | Travel, move, purchase, and renewal readiness simulator |
| **Evidence Packs** | [`/records/evidence-packs`](src/app/records/evidence-packs/page.tsx) | Claim/dispute case builder with redaction preview and ZIP export |
| **Subscriptions** | [`/subscriptions`](src/app/subscriptions/page.tsx) | Dedicated recurring spend tracker |
| **Reminders & Calendar** | [`/reminders`](src/app/reminders/page.tsx) | Timeline list and monthly calendar |
| **AI Assistant** | [`/chat`](src/app/chat/page.tsx) | Grounded vault Q&A, citations, and confirmed reminder creation |
| **Audit Logs, Billing, Settings** | [`/logs`](src/app/logs/page.tsx), [`/billing`](src/app/billing/page.tsx), [`/settings`](src/app/settings/page.tsx) | Activity logs, Stripe plans, notification rules, export & deletion |

---

## How It Works Under the Hood

```mermaid
flowchart TD
    UI["Next.js 16.4 App Router UI (React 19 + Tailwind CSS + TanStack Query)"]
    Auth["Clerk Middleware (src/proxy.ts)"]
    API["API Route Handlers (/api/v1/*)"]

    subgraph Data["Persistence & Private Files"]
        DB[("PostgreSQL + Prisma 6.19 (51 Models, 19 Migrations)")]
        Storage[("Supabase Private Bucket: documents / Local Fallback")]
    end

    subgraph Capture["Extraction & Background Processing"]
        Workers["Inngest (/api/inngest) + Direct Capture Fallback"]
        Parsers["pdf-parse • Mammoth • ExcelJS • Tesseract.js • Optional Docling"]
    end

    subgraph AI["Grounded Assistant & Retrieval"]
        Assistant["LifeAssistantOrchestrator (SQL search + optional vectors + verified excerpts + confirmed actions)"]
        Models["Configured providers and local extraction"]
    end

    UI --> Auth --> API
    API --> DB
    API --> Storage
    API --> Workers
    Workers --> Parsers --> DB
    API --> Assistant --> DB
    Assistant --> Models
```

- Workspace-scoped tools read active records and documents. The assistant combines PostgreSQL lexical and identifier matches with optional dense candidates. [Offline evaluation](docs/engineering/RETRIEVAL_EVAL.md) compares a deterministic proxy and a separate local MiniLM run. The learned reranker increased latency without improving holdout citation coverage. No hosted model quality is inferred.
- Extracted text is untrusted. Review cited passages and check dates against the original before approving changes. Assistant writes use server-side confirmation and revision checks.
- Provider configuration affects OCR, extraction, vector indexing and generation. Local text heuristics can miss fields. Check job state and retry failures.

---

## Run Locally

Use Node.js 24, npm and a disposable development PostgreSQL database. Check every service target before starting. This workspace’s existing local and preview configuration points to live Supabase. Use a separate copy and credentials for testing.

### 1. Install and configure

```bash
git clone https://github.com/Ved052007/lifekeeper.git
cd lifekeeper
npm ci
```

For a fresh checkout, copy [.env.example](.env.example) to `.env.local` with `Copy-Item .env.example .env.local` in PowerShell. Keep secrets out of Git.

| Setting | Development value |
| --- | --- |
| `NEXT_PUBLIC_APP_URL` | `http://localhost:3000` |
| `DATABASE_URL` | Application connection. For Supabase transaction pooling, use port 6543 with `pgbouncer=true`. |
| `DIRECT_URL` | Direct connection or session pooler for migrations, usually port 5432. Point both URLs at the same database. |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` | Matching Clerk test keys for sign-in. Without keys, development mode offers a signed-out preview. |
| `ENCRYPTION_KEY`, `CRON_SECRET` | Separate random secrets. Use at least 32 characters for the encryption key. |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | Supabase project settings for private storage. Keep the service role key on the server. |

### 2. Prepare a development database and storage

Confirm the database target before applying migrations. For an existing database, run the status command first and investigate any schema drift. These commands load `.env.local` explicitly for Prisma.

```bash
node --env-file=.env.local node_modules/prisma/build/index.js migrate status
# Review pending migrations and back up the isolated database before continuing.
node --env-file=.env.local node_modules/prisma/build/index.js migrate deploy
node --env-file=.env.local node_modules/prisma/build/index.js migrate status
```

When the shell supplies both URLs, use `npm run db:deploy` and `npm run db:status`. For Supabase Storage, run `node scripts/ensure-storage-bucket.mjs` to create a private `documents` bucket if missing. Check an existing bucket’s privacy settings separately.

### 3. Start the app and workers

Run `npm run dev` and open [the dashboard](http://localhost:3000/dashboard). Run `npm run dev:inngest` in a second terminal for background jobs. For optional OCR, follow the [Docling guide](DOCLING_INTEGRATION.md).

### If the dashboard says “Failed to load dashboard data”

Open [the database health check](http://localhost:3000/api/v1/health).

- **503 unhealthy** — Check the database host and project status. If Supabase is paused, resume it and wait for restoration to finish. Retry the health check before reloading the dashboard. Starting Inngest cannot restore database connectivity.
- **200 healthy** — PostgreSQL answered a simple query. If the dashboard still fails, check the Clerk session, migration status and failed request in the Next.js terminal.

Restart the app after changing `.env.local`.

## Reminders and billing

### Email reminders

Set `RESEND_API_KEY` and `REMINDER_EMAIL_FROM` on the server using a verified Resend sender. Restart the app, check notification preferences and select email when creating a reminder. The form hides this option until both settings are present and leaves it off by default.

Inngest checks due reminders every 15 minutes. As an alternative, schedule `POST /api/v1/cron/process-reminders` with `Authorization: Bearer <CRON_SECRET>`. Choose one scheduler. Failed email can retry independently of the in-app alert. `ACCEPTED` means Resend returned a receipt. Verify inbox delivery separately.

### Stripe subscriptions

1. Start in Stripe test mode. Set `STRIPE_SECRET_KEY`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, `STRIPE_WEBHOOK_SECRET` and `INTERNAL_API_KEY`.
2. Configure the plans you offer with `STRIPE_PRICE_STARTER`, `STRIPE_PRICE_PROFESSIONAL`, `STRIPE_PRICE_AGENCY` and `STRIPE_PRICE_ENTERPRISE`. Add the Enterprise variable manually if needed. Enable subscription updates for those prices in the Stripe customer portal.
3. Send the [configured Stripe events](src/lib/stripe-server.ts) to `POST /api/v1/webhooks/stripe`.
4. New subscriptions use Checkout. Owners and admins confirm changes to existing subscriptions in the portal. Abandon a change and verify the original subscription stays active. Then confirm a change and verify that the webhook updates the plan without creating a duplicate.

## Before deploying

- Run `npm run check:production-env` with production settings in the process environment. The [validator](scripts/validate-production-env.mjs) checks live Clerk keys, HTTPS URLs, database and storage settings, encryption, `CRON_SECRET`, `PINECONE_API_KEY`, `PINECONE_INDEX_NAME`, `INNGEST_EVENT_KEY` and `INNGEST_SIGNING_KEY`. Check Resend and Stripe price IDs separately.
- Test backup restoration on a staging copy, review migrations and run `npm run db:deploy` against the intended target. Verify private uploads and downloads with a signed-in test account.
- Configure `/api/v1/webhooks/clerk` with `CLERK_WEBHOOK_SECRET` and register `/api/inngest`. Verify a scheduled reminder reaches a test inbox.
- Review legacy deletion requests before enabling daily `POST /api/v1/cron/hard-delete` with `Authorization: Bearer <CRON_SECRET>`. For billing, schedule daily `GET /api/v1/cron/sync-subscriptions` with `Authorization: Bearer <INTERNAL_API_KEY>`.
- Complete the [staging checklist](docs/engineering/VERIFICATION.md#staging-acceptance-still-required) and review [open issues](docs/engineering/ISSUES.md) before public launch.

---

## Testing, Linting & Verification

See the [current test record](HANDOFF.md) for outcomes, failures and limits. Use isolated settings with external provider keys unset. A production build needs synthetic Clerk configuration for this check.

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
# With cached models and the Python environment described in RETRIEVAL_EVAL.md
npm run eval:retrieval -- --learned --json --holdout

# Multi-tenant & persistence regression tests (Node + PGlite)
npm run test:regression

# Verify all 19 PostgreSQL migrations & RLS isolation (PGlite)
npm run test:migrations

# Production build (prisma generate + next build --webpack)
npm run build
```

---

## Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Framework & UI** | Next.js `16.4.6` (App Router), React `19.3.0`, TypeScript `5.9.2`, Tailwind CSS `3.4`, Radix UI, Lucide |
| **Data & State** | Prisma `6.19.3` (PostgreSQL, 51 models, 19 migrations), TanStack Query `v5`, Zustand `v5`, Zod `4.6.7` |
| **Auth & Storage** | Clerk `7.15.2` (`src/proxy.ts`), Supabase Storage (private `documents` bucket) |
| **Document Parsing & PDF** | `pdf-parse`, `pdf-lib`, `react-pdf` with its nested `pdfjs-dist` `5.3.93` (local `/pdf-worker`), `mammoth`, `exceljs`, `tesseract.js` |
| **AI, Jobs & Billing** | Vercel AI SDK `7.0.128` (Gemini / OpenRouter / OpenAI / Anthropic), Inngest `3.54.2`, Stripe `23.0` |
| **Testing** | Jest `30.5`, React Testing Library, `node:test`, `@electric-sql/pglite` |

---

## Project Structure

```text
lifekeeper/
├── prisma/
│   ├── migrations/              # 19 PostgreSQL migrations
│   ├── schema.prisma            # 51 Prisma models
│   └── seed.ts                  # Optional seed script
├── public/
│   └── pdf-worker/              # Same-origin PDF.js worker (5.3.93)
├── scripts/                     # Storage bucket setup, DB/migration checks, seeders
├── services/docling-api/        # Optional Python FastAPI Docling OCR service
├── src/
│   ├── app/                     # App Router pages & /api/v1/* handlers
│   ├── components/              # Vault, Inbox, Records, Life Graph, Readiness, Evidence Packs, Assistant UI
│   ├── hooks/                   # Client hooks (file download, search shortcut, forms)
│   ├── lib/                     # Assistant orchestrator, capture jobs, extraction, security, records, storage
│   └── proxy.ts                 # Clerk middleware route matcher
└── tests/                       # Jest unit/integration & PGlite regression tests
```

---

## Additional Documentation

- [Deployment & Operations Guide](docs/DEPLOYMENT.md)
- [Docling Integration Guide](DOCLING_INTEGRATION.md)
- [Contributing Guide](CONTRIBUTING.md)
- [Engineering Audit Records](docs/engineering/FINAL_AUDIT.md)

---

## License

Released under the [MIT License](LICENSE).
