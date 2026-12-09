# Lifekeeper

> **Your life, organized and understood.**  
> Personal life-administration platform, private document vault, relational record engine, and grounded AI assistant.

[![Next.js 16](https://img.shields.io/badge/Next.js-16.4-black?style=for-the-badge&logo=next.js)](https://nextjs.org/)
[![React 19](https://img.shields.io/badge/React-19-blue?style=for-the-badge&logo=react)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-blue?style=for-the-badge&logo=typescript)](https://www.typescriptlang.org/)
[![Prisma ORM](https://img.shields.io/badge/Prisma-6.19-2D3748?style=for-the-badge&logo=prisma)](https://www.prisma.io/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-CSS-38B2AC?style=for-the-badge&logo=tailwind-css)](https://tailwindcss.com/)
[![Supabase](https://img.shields.io/badge/Supabase-Storage-3ECF8E?style=for-the-badge&logo=supabase)](https://supabase.com/)
[![Clerk](https://img.shields.io/badge/Clerk-Auth-6C47FF?style=for-the-badge&logo=clerk)](https://clerk.com/)
[![Stripe](https://img.shields.io/badge/Stripe-Billing-635BFF?style=for-the-badge&logo=stripe)](https://stripe.com/)
[![Inngest](https://img.shields.io/badge/Inngest-Jobs-111111?style=for-the-badge)](https://www.inngest.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-forest?style=for-the-badge)](LICENSE)

---

## Table of Contents

- [Why Lifekeeper?](#why-lifekeeper)
- [How Lifekeeper Works (End-to-End Flow)](#how-lifekeeper-works-end-to-end-flow)
- [System Architecture](#system-architecture)
- [Core Features & Workspace Map](#core-features--workspace-map)
  - [1. Universal Smart Inbox (`/documents/inbox`)](#1-universal-smart-inbox-documentsinbox)
  - [2. Private Document Vault & Inspector (`/documents`)](#2-private-document-vault--inspector-documents)
  - [3. Personal Records & Subscriptions (`/records`, `/subscriptions`)](#3-personal-records--subscriptions-records-subscriptions)
  - [4. Connected Life Graph (`/records/connections`)](#4-connected-life-graph-recordsconnections)
  - [5. Change Impact & Policy Comparison (`/documents/compare`)](#5-change-impact--policy-comparison-documentscompare)
  - [6. Opportunity & Risk Detector (`/records/insights`)](#6-opportunity--risk-detector-recordsinsights)
  - [7. Intelligent Action Center (`/records/actions`)](#7-intelligent-action-center-recordsactions)
  - [8. Life Readiness Simulator (`/records/readiness`)](#8-life-readiness-simulator-recordsreadiness)
  - [9. Claim & Evidence Pack Generator (`/records/evidence-packs`)](#9-claim--evidence-pack-generator-recordsevidence-packs)
  - [10. Timeline & Smart Reminders (`/reminders`)](#10-timeline--smart-reminders-reminders)
  - [11. Grounded AI Life Assistant & Vault Chat (`/chat`)](#11-grounded-ai-life-assistant--vault-chat-chat)
  - [12. Rich Text Notes, Global Search (`⌘K` / `Ctrl+K`), Security & Billing](#12-rich-text-notes-global-search-k--ctrlk-security--billing)
- [Technology Stack](#technology-stack)
- [API Surface Overview](#api-surface-overview)
- [Getting Started](#getting-started)
  - [1. Prerequisites](#1-prerequisites)
  - [2. Install Dependencies](#2-install-dependencies)
  - [3. Configure Environment Variables](#3-configure-environment-variables)
  - [4. Set Up Private File Storage](#4-set-up-private-file-storage)
  - [5. Initialize PostgreSQL & Prisma](#5-initialize-postgresql--prisma)
  - [6. Run Locally](#6-run-locally)
  - [7. Optional: Docling OCR Service](#7-optional-docling-ocr-service)
- [Testing, Linting & Build Verification](#testing-linting--build-verification)
- [Project Directory Structure](#project-directory-structure)
- [Additional Documentation](#additional-documentation)
- [License](#license)

---

## Why Lifekeeper?

Important personal records—insurance policies, medical paperwork, leases, vehicle documents, purchase invoices, warranties, and recurring bills—usually end up scattered across email attachments, cloud folders, and downloads. When a renewal approaches, an insurance claim arises, or a trip is coming up, finding the right version, checking what changed, and knowing what expires next is slow and error-prone.

**Lifekeeper** turns passive file storage into an organized, connected personal system:
1. **Capture without silent mutations:** Upload files through **Smart Inbox** or the **Document Vault**, inspect extracted fields alongside source snippets, and approve updates before records change.
2. **Connect everything you own and owe:** Link documents directly to **Assets**, **Bills**, **Warranties**, **Subscriptions**, **Important Dates**, **Reminders**, and **People** via a typed **Connected Life Graph**.
3. **Catch what changed and what's at risk:** Compare policy renewals side by side, detect recurring price hikes, cancellation windows, or conflicting expiration dates, and act from one **Action Center**.
4. **Prepare & prove with confidence:** Simulate readiness for real-world events (travel, moving, renewals, claims) and export redacted, checksum-verified **Evidence Packs**.
5. **Ask questions grounded in your vault:** Query records and documents through the **AI Life Assistant** with prompt-injection isolation, citations, and explicit human confirmation for any write action.

---

## How Lifekeeper Works (End-to-End Flow)

```text
  Upload PDF / Photo / Office Doc
                │
                ▼
     Smart Inbox & Ingestion ──► Private Storage (Supabase) + Text / OCR Extraction
                │
                ▼
     Review & Approve Screen ──► Creates / Links Assets, Bills, Warranties, Reminders
                │
       ┌────────┴─────────────────────────┐
       ▼                                  ▼
 Connected Life Graph              Change & Risk Intelligence
 (Typed Entity Links)              (Renewal Diffs + 10-Category Insight Scan)
       │                                  │
       └────────┬─────────────────────────┘
                ▼
     Action Center  •  Life Readiness Simulator  •  Evidence Pack ZIP Export
```

---

## System Architecture

```mermaid
flowchart TD
    Client["Next.js 16.4 App Router UI (React 19 + Tailwind CSS + TanStack Query + Zustand)"]
    Proxy["src/proxy.ts (Clerk Route Protection)"]
    API["Next.js Route Handlers (/api/v1/*)"]

    subgraph Core["Persistence & Private Storage"]
        DB[("PostgreSQL + Prisma 6.19 (50 Models, 15 Migrations)")]
        Storage[("Supabase Private Bucket: documents")]
        Redis[("Upstash Redis / Pg Counter Fallback")]
    end

    subgraph Workers["Async Workers & OCR"]
        Inngest["Inngest (/api/inngest, 9 Workers)"]
        Parsers["pdf-parse • Mammoth • ExcelJS • Tesseract.js"]
        Docling["Optional FastAPI Docling Service (services/docling-api)"]
    end

    subgraph Intelligence["AI & Retrieval"]
        Assistant["Grounded Assistant & Approval Intents"]
        Search["Lexical + Hybrid Search (Pinecone / pgvector)"]
        Providers["Gemini • OpenRouter • OpenAI • Anthropic"]
    end

    Client --> Proxy --> API
    API --> DB
    API --> Storage
    API --> Redis
    API --> Inngest
    Inngest --> Parsers
    Inngest --> Docling
    Inngest --> DB
    API --> Assistant
    Assistant --> Search
    Assistant --> Providers
```

---

## Core Features & Workspace Map

| Workspace Area | Route | What It Does |
| :--- | :--- | :--- |
| **Overview** | [`/dashboard`](src/app/dashboard/page.tsx) | Workspace KPIs, storage meter, upcoming timeline radar, and recent activity |
| **Action Center** | [`/records/actions`](src/app/records/actions/page.tsx) | Unified daily action queue, weekly briefing counts, snooze/resolve/undo |
| **Smart Inbox** | [`/documents/inbox`](src/app/documents/inbox/page.tsx) | Deduplicated upload intake, extraction preview, and approval into records |
| **Document Vault** | [`/documents`](src/app/documents/page.tsx) | Category filtering, folders, upload progress, previewer, inspector, and sharing |
| **Compare Versions** | [`/documents/compare`](src/app/documents/compare/page.tsx) | Side-by-side policy/contract diffing with excerpt and page evidence |
| **Personal Records** | [`/records`](src/app/records/page.tsx) | Assets, Bills, Warranties, Subscriptions, and Important Dates |
| **Life Graph** | [`/records/connections`](src/app/records/connections/page.tsx) | Interactive typed links connecting documents, assets, bills, and reminders |
| **Opportunity & Risk Insights** | [`/records/insights`](src/app/records/insights/page.tsx) | Automated detector for expirations, price spikes, duplicates, and conflicts |
| **Life Readiness** | [`/records/readiness`](src/app/records/readiness/page.tsx) | Event preparation checklists (travel, moving, renewals) with date simulation |
| **Evidence Packs** | [`/records/evidence-packs`](src/app/records/evidence-packs/page.tsx) | Guided claim/dispute case builder with redaction preview and ZIP export |
| **Subscriptions** | [`/subscriptions`](src/app/subscriptions/page.tsx) | Dedicated recurring-spend tracking and renewal status |
| **Reminders** | [`/reminders`](src/app/reminders/page.tsx) | Upcoming, Overdue, Completed, and Monthly Calendar timeline views |
| **AI Assistant** | [`/chat`](src/app/chat/page.tsx) | Grounded conversational Q&A over records and vault documents |
| **Audit Logs, Billing, Settings** | [`/logs`](src/app/logs/page.tsx), [`/billing`](src/app/billing/page.tsx), [`/settings`](src/app/settings/page.tsx) | Immutable activity trail, Stripe plans/portal, profile, keys, export & deletion |

### 1. Universal Smart Inbox (`/documents/inbox`)
- **Deduplicated Capture:** Computes a workspace-scoped SHA-256 document ID so re-uploading the same bytes reopens the existing Inbox item rather than creating duplicates.
- **Asynchronous Processing:** Dispatches `processInbox` via Inngest to extract text, classify the document, and detect dates, amounts, and related records.
- **Human-in-the-Loop Approval:** Displays extracted values next to source excerpts and uncertainty indicators; accepting creates/links an Asset, Bill, Warranty, or Reminder in one serializable Prisma transaction.

### 2. Private Document Vault & Inspector (`/documents`)
- **Supported Formats:** PDF, DOCX, DOC, XLSX, TXT, MD, CSV, JPG/JPEG, PNG, WEBP, and GIF (`MAX_FILE_UPLOAD_SIZE` defaults to 50 MB in `src/lib/config/env.ts`).
- **Category & Folder Organization:** Filter by life categories (`Insurance policies`, `Health & medical`, `Legal & estate`, `Property & taxes`, `Family & vital records`) or organize into nested color-tagged folders (`/documents/folder/[folderId]`).
- **Dedicated Document Inspector (`/documents/[id]`):** Inline PDF/image preview, tag management, linked Asset/Bill/Warranty/Reminder chips, version metadata, authenticated downloads (`Cache-Control: private, no-store`, sanitized `Content-Disposition`), and revocable expiring share links (`/shared/[token]`).

### 3. Personal Records & Subscriptions (`/records`, `/subscriptions`)
Structured, workspace-scoped tables backed by Prisma models (`LifeAsset`, `PersonalBill`, `PersonalWarranty`, `PersonalSubscription`, `LifeReminder`, `LifeProfile`) with bidirectional document links:
- **Assets:** Electronics, vehicles, real estate, purchase dates, prices, and attached receipts/manuals.
- **Bills:** Provider, amount, currency, billing frequency, due date, and payment status.
- **Warranties:** Product, manufacturer, purchase date, duration, expiration date, and proof of purchase.
- **Subscriptions:** Recurring provider, billing cycle, amount, status, and renewal date.
- **Important Dates:** Standalone milestones linked to reminders and readiness events.

### 4. Connected Life Graph (`/records/connections`)
- Powered by `src/lib/life-graph/` (`life_graph_nodes` and `life_graph_edges` tables with workspace-qualified foreign keys).
- Links documents, assets, people, bills, subscriptions, policies, reminders, events, and evidence collections with typed edges.
- Allows inspecting neighbors, changing relationship types, confirming suggestions, and removing links from detail views or `/records/connections`.

### 5. Change Impact & Policy Comparison (`/documents/compare`)
- Compares two versions of an insurance policy, contract, lease, bill, or subscription side by side (`src/lib/documents/comparisons.ts`, `compare-text.ts`).
- Detects changes in premiums/prices, dates, coverage limits, fees, exclusions, and obligations using normalized numeric comparisons and page/excerpt evidence—without silently overwriting active records.

### 6. Opportunity & Risk Detector (`/records/insights`)
- Evaluates workspace records and document excerpts (`src/lib/insights/` + scheduled Inngest `scanWorkspaceInsights` job) across categories including expiring warranties, cancellation notice windows, recurring cost increases, duplicate candidates, overlapping benefits, missing documents, conflicting dates, and deadline clusters.
- Supports acknowledging, snoozing, and resolving findings with revision checks and deduplication.

### 7. Intelligent Action Center (`/records/actions`)
- Aggregates urgent reminders, risk insights, pending Inbox reviews, saved comparisons, and upcoming renewals (`src/lib/actions/`).
- Displays transparent reasoning (*what happened*, *why it matters*, *source link*), weekly briefing counts, and reversible resolution/snooze actions.

### 8. Life Readiness Simulator (`/records/readiness`)
- Event preparation workspaces (`src/lib/readiness/`) for international travel, moving residence, major purchases, vehicle renewals, claims, and custom events.
- Connects existing graph records and documents, highlights missing or expiring prerequisites (e.g., an ID expiring before a target date), estimates recorded costs, and dynamically recalculates tasks when you simulate different target dates.

### 9. Claim & Evidence Pack Generator (`/records/evidence-packs`)
- Guided evidence assembly (`src/lib/evidence-packs/`) for warranty claims, insurance claims, purchase disputes, and rental documentation.
- Lets you select documents, inspect and redact sensitive strings in text-copy previews, preserve originals untouched, verify SHA-256 file digests, and export a bounded ZIP archive.

### 10. Timeline & Smart Reminders (`/reminders`)
- Views for **Upcoming**, **Overdue**, **Completed**, and **Monthly Calendar**.
- Create, edit, complete, dismiss, reopen, or snooze reminders, approve AI-suggested reminders from extracted records, and process due alerts via `/api/v1/cron/process-reminders`.

### 11. Grounded AI Life Assistant & Vault Chat (`/chat`)
- **AI Life Assistant (`/api/v1/ai/assistant`, `src/lib/ai/assistant/`):** Queries your records, reminders, and spending with source citations. Mutating actions (`write-intents.ts`) require explicit signed/persisted user confirmation before writing to the database.
- **Vault Document Chat (`/api/v1/ai/document-chat`):** Verifies excerpts against active workspace documents and isolates retrieved document text inside `<untrusted_vault_data>` boundaries to resist prompt injection.
- **No-Key Graceful Fallback:** When LLM keys are omitted locally, extraction uses deterministic text heuristics and the assistant returns grounded database lookups without external LLM calls.

### 12. Rich Text Notes, Global Search (`⌘K` / `Ctrl+K`), Security & Billing
- **Plate.js Editor:** Rich-text editing with slash commands, markdown shortcuts, KaTeX math, code blocks, and optional AI assistance (`src/components/editor/`).
- **Global Command Palette (`⌘K` / `Ctrl+K`):** Searches across documents, subscriptions, bills, warranties, assets, and important dates (`/api/v1/search/global`), plus saved searches (`/api/v1/saved-searches`).
- **Multi-Tenant Isolation & Rate Limiting:** Every workspace query is scoped by `organizationId` and active non-deleted records; `src/lib/rate-limit.ts` provides Upstash Redis → PostgreSQL atomic counter → bounded in-memory rate limiting; GDPR data export (`/api/v1/account/export`) and 30-day soft-delete purge (`/api/v1/cron/hard-delete`) are built in.
- **Billing & Usage Guards:** Stripe Checkout, Customer Portal, webhook lease reconciliation (`/api/v1/webhooks/stripe`), and per-feature usage metering (`src/lib/billing/`).

---

## Technology Stack

| Layer | Technologies Used |
| :--- | :--- |
| **Framework & Runtime** | Next.js `16.4.6` (App Router, `output: 'standalone'`), React `19.3.0`, Node.js `>=20.9.0` |
| **Language & Validation** | TypeScript `5.x`, Zod `3.25` |
| **Styling & UI** | Tailwind CSS `3.4`, Radix UI primitives, Lucide icons, Framer Motion, Recharts, Plate.js `53.3` |
| **State & Data** | TanStack React Query `v5`, Zustand `v5` |
| **Database & ORM** | PostgreSQL, Prisma ORM `6.19.3` (50 models, 15 SQL migrations) |
| **Storage** | Supabase Storage (`@supabase/supabase-js`) private bucket `documents` (with local dev fallback) |
| **Authentication** | Clerk (`@clerk/nextjs` `6.39.7`) + `src/proxy.ts` + dev stub fallback when unconfigured locally |
| **AI & Vector Retrieval** | Vercel AI SDK (`ai` `7.0.128`), Google Gemini, OpenRouter, OpenAI, Anthropic, Pinecone, optional `pgvector` |
| **Document Parsing & OCR** | `pdf-parse`, `pdf-lib`, `pdfjs-dist`, `mammoth`, `exceljs`, `tesseract.js` `6.0`, optional Python Docling API |
| **Background Jobs & Cache** | Inngest `3.x` (9 workers), Upstash Redis / `ioredis`, PostgreSQL rate-limit counters |
| **Billing** | Stripe SDK `23.0` + webhook event lease deduplication |
| **Testing** | Jest `30.5`, React Testing Library, Node `node:test` regressions, `@electric-sql/pglite` `0.5.8` |

---

## API Surface Overview

All workspace APIs live under `/api/v1/*` (alongside `/api/inngest`, `/api/docling/[...path]`, `/api/uploadthing`, and `/api/webhooks/github-discord`):

| Domain | Representative Endpoints | Purpose |
| :--- | :--- | :--- |
| **Documents & Vault** | `GET/POST /api/v1/documents`, `POST /api/v1/documents/upload`, `GET/PATCH/DELETE /api/v1/documents/[id]`, `GET /api/v1/documents/[id]/download`, `POST /api/v1/documents/[id]/share`, `GET /api/v1/shared/[token]` | Upload, stream download, tags, folders, permissions, sharing |
| **Smart Inbox & Diffs** | `/api/v1/inbox`, `/api/v1/documents/[id]/intelligence/{approve,reject,convert}`, `/api/v1/documents/compare` | Async ingestion, reviewed conversion, version comparisons |
| **Records & Graph** | `/api/v1/records/{assets,bills,warranties,subscriptions,important-dates,summary}`, `/api/v1/relationships` | Personal records CRUD and typed Life Graph edges |
| **Actions, Insights & Readiness** | `/api/v1/records/actions`, `/api/v1/records/insights`, `/api/v1/records/readiness`, `/api/v1/records/evidence-packs` | Daily Action Center, 10-category insights, readiness & ZIP packs |
| **Reminders & Search** | `/api/v1/reminders`, `/api/v1/reminders/[id]/{complete,snooze,dismiss,reopen}`, `/api/v1/reminders/suggestions`, `/api/v1/search/global`, `/api/v1/saved-searches` | Reminder lifecycle, AI suggestions, global & saved search |
| **AI Assistant & Vectors** | `/api/v1/ai/assistant`, `/api/v1/ai/document-chat`, `/api/v1/conversations`, `/api/v1/vectors/search/hybrid` | Assistant with confirmation intents, RAG chat, hybrid search |
| **Account, Audit & Billing** | `/api/v1/audit-logs`, `/api/v1/account/{export,delete}`, `/api/v1/billing/{subscription,portal,usage}`, `/api/v1/webhooks/{clerk,stripe}` | Compliance logs, GDPR export/purge, billing & webhooks |
| **Health & Cron** | `/api/v1/health/{,db}`, `/api/v1/cron/{process-reminders,sync-subscriptions,hard-delete}` | Liveness/DB checks and secret-authenticated background jobs |

---

## Getting Started

### 1. Prerequisites
- **Node.js** `>= 20.9.0` and **npm** `>= 8.0.0` (CI runs Node 24)
- **PostgreSQL 15+** (local Postgres or Supabase / Neon)
- **Clerk account** (optional in `development`—Lifekeeper falls back to dev stubs when Clerk keys are absent, while `production` enforces real matching Clerk keys)
- **Supabase project** (for private object storage in production; local dev uses `src/lib/local-storage.ts` if unconfigured)
- *(Optional)* **Python 3.11+** if running the local Docling OCR service (`services/docling-api`)

### 2. Install Dependencies
```bash
git clone https://github.com/Ved052007/lifekeeper.git
cd lifekeeper
npm install
```

### 3. Configure Environment Variables
Copy `.env.example` to `.env.local`:

```bash
cp .env.example .env.local
```

Key groups (see `.env.example` and [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for the complete reference):

```env
# --- Core Database (Required for persistence) ---
DATABASE_URL="postgresql://postgres:[PASSWORD]@[HOST]:6543/postgres?pgbouncer=true"
DIRECT_URL="postgresql://postgres:[PASSWORD]@[HOST]:5432/postgres"

# --- Core App & Security ---
NEXT_PUBLIC_APP_URL="http://localhost:3000"
ENCRYPTION_KEY="replace-with-at-least-32-random-characters"
CRON_SECRET="replace-with-a-strong-random-secret"
PLATFORM_ADMIN_CLERK_IDS=""

# --- Authentication (Clerk — required in production; stubbed in local dev if omitted) ---
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY="pk_test_..."
CLERK_SECRET_KEY="sk_test_..."
CLERK_WEBHOOK_SECRET="whsec_..."

# --- Private File Storage (Supabase — required in production) ---
NEXT_PUBLIC_SUPABASE_URL="https://[PROJECT].supabase.co"
NEXT_PUBLIC_SUPABASE_ANON_KEY="eyJ..."
SUPABASE_SERVICE_ROLE_KEY="eyJ..."

# --- AI & Retrieval (Optional locally — falls back to deterministic extraction/search) ---
GEMINI_API_KEY="AIza..."
OPENROUTER_API_KEY=""
OPENAI_API_KEY=""
ANTHROPIC_API_KEY=""
PINECONE_API_KEY=""
PINECONE_INDEX_NAME="lifekeeper-index"
ENABLE_PGVECTOR_FALLBACK="false"

# --- Background Jobs, Cache, Billing & Docling (Optional locally) ---
INNGEST_EVENT_KEY=""
INNGEST_SIGNING_KEY=""
UPSTASH_REDIS_REST_URL=""
UPSTASH_REDIS_REST_TOKEN=""
STRIPE_SECRET_KEY=""
STRIPE_WEBHOOK_SECRET=""
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=""
DOCLING_ENABLED="false"
DOCLING_SERVICE_URL="http://localhost:8001"
DOCLING_API_TOKEN=""
```

### 4. Set Up Private File Storage
Lifekeeper stores uploaded originals in a **private** Supabase Storage bucket named `documents`:

```bash
node scripts/ensure-storage-bucket.mjs
# or, with Supabase CLI / psql environment variables:
./scripts/setup-supabase-storage.sh
```

### 5. Initialize PostgreSQL & Prisma
```bash
# Generate Prisma Client
npm run db:generate

# Apply all 15 tracked SQL migrations
npm run db:deploy
# (Or during local schema development: npm run db:migrate)

# Optional: seed demo organizations / sample Lifekeeper vault data
npm run db:seed
node scripts/seed-lifekeeper-vault.mjs
```

### 6. Run Locally
```bash
# Start Next.js development server (http://localhost:3000)
npm run dev:next

# In a second terminal (optional): start local Inngest dev worker
npm run dev:inngest
```

### 7. Optional: Docling OCR Service
For advanced layout-preserving PDF and scanned document extraction (see [DOCLING_INTEGRATION.md](DOCLING_INTEGRATION.md)):

```bash
# Start local FastAPI Docling wrapper (port 8001)
npm run dev:docling
```

---

## Testing, Linting & Build Verification

```bash
# Unit & integration tests (Jest)
npm test

# Multi-tenant & persistence regression suite (Node + PGlite)
npm run test:regression

# Verify all 15 PostgreSQL migrations, RLS role isolation, and atomic counters (PGlite)
npm run test:migrations

# Build-scope TypeScript check & ESLint
npm run type-check
npm run lint

# Production build (runs prisma generate + next build --webpack -> standalone output)
npm run build

# Validate required production environment variables before deploying
npm run check:production-env
```

---

## Project Directory Structure

```text
lifekeeper/
├── prisma/
│   ├── migrations/                  # 15 PostgreSQL migrations (schema, RLS, life records, graph, actions)
│   ├── schema.prisma                # Prisma data model (50 models)
│   └── seed.ts                      # Initial organization seed script
├── public/                          # Icons, web manifest, PDF.js worker, static assets
├── scripts/                         # Storage setup, DB verification, migration test harness, Inngest/env helpers
├── services/
│   └── docling-api/                 # Optional Python FastAPI microservice wrapping Docling
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── docling/[...path]/   # Docling proxy routes
│   │   │   ├── inngest/             # Inngest worker endpoint
│   │   │   ├── uploadthing/         # UploadThing handler
│   │   │   ├── v1/                  # Versioned REST API (documents, inbox, records, relationships, AI, billing, audit, cron)
│   │   │   └── webhooks/            # GitHub-to-Discord webhook translator
│   │   ├── billing/                 # Plan & usage management UI
│   │   ├── chat/                    # Grounded AI Life Assistant workspace
│   │   ├── dashboard/               # Workspace overview & AI analytics
│   │   ├── documents/               # Vault, Smart Inbox (/inbox), Compare (/compare), Detail ([id]), Folders
│   │   ├── logs/                    # Audit log viewer
│   │   ├── onboarding/              # First-time setup walkthrough
│   │   ├── records/                 # Records, Actions, Life Graph (/connections), Insights, Readiness, Evidence Packs
│   │   ├── reminders/               # Timeline & monthly calendar
│   │   ├── settings/                # Profile, notification preferences, API keys, export & deletion
│   │   ├── shared/[token]/          # Time-limited public document share viewer
│   │   ├── sign-in/ & sign-up/      # Clerk authentication pages
│   │   └── subscriptions/           # Subscription tracker view
│   ├── components/                  # Workspace shell, Inbox, Vault, Graph, Actions, Readiness, Evidence Packs, Editor, UI primitives
│   ├── hooks/                       # Client hooks (search shortcut, debounce, validation, file upload)
│   ├── lib/
│   │   ├── actions/                 # Action Center aggregation & resolution
│   │   ├── ai/                      # Assistant orchestrator, confirmation intents, extractor, chunker, hybrid/vector search
│   │   ├── audit/                   # Immutable audit logging & query service
│   │   ├── billing/                 # Stripe checkout, webhook leases, usage guards
│   │   ├── documents/               # Processing state, revisions, policy diffs, source attribution
│   │   ├── evidence-packs/          # Case builder, text redaction, ZIP assembly
│   │   ├── file-processing/         # PDF, Office, text, OCR & Docling adapters
│   │   ├── inbox/                   # Deduplicated Inbox capture & approval flow
│   │   ├── inngest/                 # Inngest client & 9 registered background functions
│   │   ├── insights/                # 10-category risk & opportunity detector
│   │   ├── life-graph/              # Typed entity node/edge services
│   │   ├── readiness/               # Event preparation simulator
│   │   ├── records/                 # Assets, bills, warranties, subscriptions, dates & atomic conversion
│   │   ├── reminders/               # Reminder CRUD, suggestions & scheduler service
│   │   ├── security/                # Tenant access policy, platform admin allowlist, request body bounds
│   │   └── storage/                 # Private Supabase Storage & object key helpers
│   └── proxy.ts                     # Clerk route matcher middleware
└── tests/                           # Jest unit/integration tests & PGlite regression suites
```

---

## Additional Documentation

- [Deployment & Operations Guide](docs/DEPLOYMENT.md) — Production environment variables, cron schedules, and pre-launch checklist
- [Docling Integration Guide](DOCLING_INTEGRATION.md) — Setting up the optional Docling OCR microservice
- [Contributing Guide](CONTRIBUTING.md) — Branching, commit conventions, and code guidelines
- [Engineering & Evolution Records](docs/engineering/FINAL_AUDIT.md) — Technical audit records, architecture map, and verification reports

---

## License

Released under the [MIT License](LICENSE).
