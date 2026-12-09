# Lifekeeper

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

## What is Lifekeeper?

Important personal paperwork—insurance policies, medical lab reports, tax returns, warranties, property deeds, receipts, and recurring bills—usually ends up scattered across email attachments, download folders, and cloud drives.

**Lifekeeper** gives you one private workspace to store, understand, and act on everything you own and owe:

- **Store files in one private vault:** Upload single or multiple PDFs, photos, Word docs, spreadsheets, or notes into custom folders or Vault Root.
- **Read what's inside automatically:** Lifekeeper reads uploaded documents, extracts dates, amounts, providers, and policy/invoice numbers, and shows exact source snippets so you can review before saving changes.
- **Track bills, subscriptions, warranties & assets:** Keep structured personal records linked back to their original proof documents.
- **Never miss a deadline:** Turn extracted due dates and renewals into calendar reminders, check your daily **Needs attention** feed, and compare renewed policies side by side.
- **Ask questions across your vault:** Chat with the **AI Assistant** about any document—even files with generic or random filenames—with citations and confirmation cards before creating reminders.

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

### 3. Manage Records, Subscriptions & Reminders
- **Records (`/records`):** Track your **Assets**, **Bills**, **Warranties**, **Subscriptions**, and **Important Dates** with attached proof documents.
- **Subscriptions (`/subscriptions`):** Monitor recurring monthly/annual plans and renewal dates.
- **Reminders & Calendar (`/reminders`):** Switch between **Upcoming**, **Overdue**, **Completed**, and **Calendar** views, snooze or complete tasks, and inspect AI-suggested reminders.
- **Needs attention (`/records/actions`):** One daily queue surfacing urgent reminders, risk/price-hike insights (`/records/insights`), pending Inbox items, and upcoming renewals.

### 4. Connect, Prepare & Export Proof
- **Life Graph (`/records/connections`):** Link people, documents, assets, bills, and reminders together so related records stay connected.
- **Compare Versions (`/documents/compare`):** Compare an old policy or contract against a renewal to highlight changes in premiums, limits, dates, and terms.
- **Life Readiness (`/records/readiness`):** Simulate preparation checklists for travel, moving, vehicle renewals, or major purchases.
- **Evidence Packs (`/records/evidence-packs`):** Bundle documents for insurance claims or disputes, redact sensitive strings in text copies while keeping originals untouched, and export a checksum-verified ZIP archive.

### 5. Ask the AI Assistant (`/chat`) & Search Anywhere (`Ctrl+K` / `⌘K`)
- Press **`Ctrl+K`** (or **`⌘K`** on Mac) from any screen to search across documents and personal records.
- Open **Assistant** (`/chat`) to ask questions grounded strictly in your private vault:
  - *"Summarise all my insurance policies."* (Matches extracted policy text and classifications even if a file was named `abc.pdf` or filed under **Other**.)
  - *"How many uploaded documents are subscriptions?"*
  - *"Find all bill due dates in Vault Root and add them to reminders."* (Discovers due dates across random-named files and shows an interactive confirmation card before saving reminders.)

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
        DB[("PostgreSQL + Prisma 6.19 (51 Models, 18 Migrations)")]
        Storage[("Supabase Private Bucket: documents / Local Fallback")]
    end

    subgraph Capture["Extraction & Background Processing"]
        Workers["Inngest (/api/inngest) + Direct Capture Fallback"]
        Parsers["pdf-parse • Mammoth • ExcelJS • Tesseract.js • Optional Docling"]
    end

    subgraph AI["Grounded Assistant & Retrieval"]
        Assistant["LifeAssistantOrchestrator (Lexical + Catalog + Confirmation Intents)"]
        Models["Gemini / OpenRouter / OpenAI / Anthropic / Local Heuristic Fallback"]
    end

    UI --> Auth --> API
    API --> DB
    API --> Storage
    API --> Workers
    Workers --> Parsers --> DB
    API --> Assistant --> DB
    Assistant --> Models
```

- **Tenant & User Isolation:** Every workspace query is scoped by `organizationId` and active non-deleted rows, with explicit access checks via `canAccessDocument`.
- **Prompt-Injection Boundary:** Document text and record notes are injected strictly inside `<untrusted_vault_data>` boundaries and mutating AI actions (such as reminder batches) require user confirmation before persistence.
- **No-Dead-End Local Fallbacks:** If Inngest isn't running locally, uploads automatically fall back to direct extraction; if LLM keys aren't set, extraction and assistant lookups use deterministic text parsing and database queries.

---

## Run Locally

### 1. Prerequisites
- **Node.js `>= 20.9.0`** and **npm `>= 8.0.0`**
- **PostgreSQL 15+** (Supabase Postgres, Neon, or local Postgres)
- **Clerk** keys (required in production; dev stubs activate locally if omitted)
- **Supabase Storage** keys (recommended for private `documents` bucket; local disk fallback works in dev)

### 2. Install & Configure Environment
```bash
git clone https://github.com/Ved052007/lifekeeper.git
cd lifekeeper
npm install
cp .env.example .env.local
```

Minimum variables to set in `.env.local`:

```env
DATABASE_URL="postgresql://..."
DIRECT_URL="postgresql://..."
NEXT_PUBLIC_APP_URL="http://localhost:3000"
ENCRYPTION_KEY="replace-with-at-least-32-random-characters"
CRON_SECRET="replace-with-a-random-secret"

# Clerk Auth
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY="pk_test_..."
CLERK_SECRET_KEY="sk_test_..."

# Supabase Private Storage
NEXT_PUBLIC_SUPABASE_URL="https://[PROJECT].supabase.co"
NEXT_PUBLIC_SUPABASE_ANON_KEY="eyJ..."
SUPABASE_SERVICE_ROLE_KEY="eyJ..."

# Optional AI Keys (deterministic fallback runs if omitted)
GEMINI_API_KEY="AIza..."
OPENROUTER_API_KEY=""
OPENAI_API_KEY=""
ANTHROPIC_API_KEY=""
```

### 3. Prepare Storage & Database
```bash
# Ensure private 'documents' storage bucket exists in Supabase
node scripts/ensure-storage-bucket.mjs

# Generate Prisma Client and apply all 18 migrations
npm run db:generate
npm run db:deploy
```

*(Optional)* Seed sample workspace data:
```bash
npm run db:seed
```

### 4. Start the App
```bash
npm run dev
```

Open **[http://localhost:3000](http://localhost:3000)**.

*(Optional)* Run Inngest or the local Python Docling OCR microservice in separate terminals:
```bash
npm run dev:inngest
npm run dev:docling
```

---

## Testing, Linting & Verification

```bash
# Unit & integration tests (Jest)
npm test

# Build-scope TypeScript check & ESLint
npm run type-check
npm run lint

# Multi-tenant & persistence regression tests (Node + PGlite)
npm run test:regression

# Verify all 18 PostgreSQL migrations & RLS isolation (PGlite)
npm run test:migrations

# Production build (prisma generate + next build --webpack)
npm run build
```

---

## Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Framework & UI** | Next.js `16.4.6` (App Router), React `19.3.0`, TypeScript `5.8.3`, Tailwind CSS `3.4`, Radix UI, Lucide |
| **Data & State** | Prisma `6.19.3` (PostgreSQL, 51 models, 18 migrations), TanStack Query `v5`, Zustand `v5`, Zod `4.6.7` |
| **Auth & Storage** | Clerk `6.39.7` (`src/proxy.ts`), Supabase Storage (private `documents` bucket) |
| **Document Parsing & PDF** | `pdf-parse`, `pdf-lib`, `react-pdf` + `pdfjs-dist` `5.3.93` (local `/pdf-worker`), `mammoth`, `exceljs`, `tesseract.js` |
| **AI, Jobs & Billing** | Vercel AI SDK `7.0.128` (Gemini / OpenRouter / OpenAI / Anthropic), Inngest `3.40`, Stripe `23.0` |
| **Testing** | Jest `30.5`, React Testing Library, `node:test`, `@electric-sql/pglite` |

---

## Project Structure

```text
lifekeeper/
├── prisma/
│   ├── migrations/              # 18 PostgreSQL migrations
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
