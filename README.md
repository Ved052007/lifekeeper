# Lifekeeper

> **Your life, organized and understood.**  
> Intelligent personal life administration platform, encrypted document vault, and grounded AI assistant.

[![Next.js 15](https://img.shields.io/badge/Next.js-15-black?style=for-the-badge&logo=next.js)](https://nextjs.org/)
[![React 19](https://img.shields.io/badge/React-19-blue?style=for-the-badge&logo=react)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-blue?style=for-the-badge&logo=typescript)](https://www.typescriptlang.org/)
[![Prisma ORM](https://img.shields.io/badge/Prisma-ORM-2D3748?style=for-the-badge&logo=prisma)](https://www.prisma.io/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-CSS-38B2AC?style=for-the-badge&logo=tailwind-css)](https://tailwindcss.com/)
[![Supabase](https://img.shields.io/badge/Supabase-Storage-3ECF8E?style=for-the-badge&logo=supabase)](https://supabase.com/)
[![Stripe](https://img.shields.io/badge/Stripe-Billing-635BFF?style=for-the-badge&logo=stripe)](https://stripe.com/)
[![Clerk](https://img.shields.io/badge/Clerk-Auth-6C47FF?style=for-the-badge&logo=clerk)](https://clerk.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-forest?style=for-the-badge)](LICENSE)

---

## Table of Contents

- [Overview](#overview)
- [System Architecture](#system-architecture)
- [Core Features & Modules](#core-features--modules)
  - [1. Document Vault & Ingestion](#1-document-vault--ingestion)
  - [2. Personal Records Engine](#2-personal-records-engine)
  - [3. Timeline & Smart Reminders](#3-timeline--smart-reminders)
  - [4. Lifekeeper AI Life Assistant (/chat)](#4-lifekeeper-ai-life-assistant-chat)
  - [5. Notion-Style Plate.js Rich Text Editor](#5-notion-style-platejs-rich-text-editor)
  - [6. Global Command Palette (Ctrl+K / ⌘K)](#6-global-command-palette-ctrlk--k)
  - [7. Stripe Billing & Metered Usage Guard](#7-stripe-billing--metered-usage-guard)
  - [8. Security, Audit Logs & GDPR Compliance](#8-security-audit-logs--gdpr-compliance)
- [Technology Stack](#technology-stack)
- [API Reference Overview](#api-reference-overview)
- [Getting Started](#getting-started)
  - [Prerequisites](#prerequisites)
  - [Environment Configuration](#environment-configuration)
  - [Database Setup & Seed](#database-setup--seed)
  - [Running Development Servers](#running-development-servers)
- [Testing & Quality Verification](#testing--quality-verification)
- [Project Directory Structure](#project-directory-structure)
- [License](#license)

---

## Overview

Modern life administration is fragmented across paper files, desktop folders, email attachments, and web portals. When an emergency happens, a policy renews, a warranty expires, or a tax deadline arrives, finding the exact clause, receipt, or deed is stressful and time-consuming.

**Lifekeeper** solves this by unifying:
1. **Encrypted Document Vault**: Multi-format storage with multimodal OCR and byte-level streaming uploads.
2. **Relational Life Records**: Automatically linking documents to structured subscriptions, bills, warranties, and assets.
3. **Smart Timeline & Reminders**: AI-detected renewal windows, deadlines, and multi-view calendar timelines.
4. **Grounded AI Life Assistant**: A conversational AI engine that queries personal records and documents with verified citations and safe tool-calling guardrails.
5. **Editorial Design System**: A calm, distraction-free aesthetic (`#F7F6F2` warm neutral, `#47634F` forest green, `#E8EDE5` pale sage) built for consumer trust.

---

## System Architecture

```mermaid
flowchart TD
    Client["Next.js 15 Client (React 19 + Tailwind CSS)"]
    EdgeAuth["Clerk Edge Middleware Authentication"]
    API["Next.js App Router API Routes (/api/v1/*)"]
    
    subgraph Data & Storage
        PrismaDB[("PostgreSQL Database (Prisma ORM)")]
        Storage[("Supabase Private S3 Storage")]
        VectorDB[("Pinecone / Pgvector Hybrid Index")]
    end
    
    subgraph AI & Orchestration
        Orchestrator["Grounded RAG Assistant Orchestrator"]
        LLM["Google Gemini / OpenAI GPT-4o / Anthropic"]
        OCR["Multimodal OCR (Tesseract / Docling)"]
    end
    
    subgraph Background Processing
        InngestQueue["Inngest Job Queue"]
        CronWorkers["Automated Cron Workers"]
    end

    Client --> EdgeAuth
    EdgeAuth --> API
    API --> PrismaDB
    API --> Storage
    API --> Orchestrator
    Orchestrator --> VectorDB
    Orchestrator --> LLM
    API --> InngestQueue
    InngestQueue --> OCR
    InngestQueue --> PrismaDB
    CronWorkers --> PrismaDB
```

---

## Core Features & Modules

### 1. Document Vault & Ingestion
- **Multi-Format Ingestion**: Supports PDF, JPG, JPEG, PNG, DOCX, XLSX, TXT, and CSV up to 50MB.
- **Genuine Upload Progress**: Real byte-level upload progress tracking via `XMLHttpRequest.upload.onprogress`.
- **Dual View Modes**: Smooth toggle between responsive Grid Cards and dense Table List views.
- **Server-Side Search & Filter**: Real-time search across titles, summaries, tags, categories, and date ranges.
- **Dedicated Document Inspector (`/documents/[id]`)**:
  - Live PDF streaming embed (`<iframe>`/`<embed>`).
  - Direct image viewer for receipts and photos.
  - Tag management with instant add/remove.
  - Cross-linked `LifeAsset` and `LifeReminder` chips.
  - Secure downloads with RFC 5987 sanitized headers.
- **Folder Hierarchy**: Nested folders with color tags, drag-and-drop reorganization, and atomic unlinking transactions.

### 2. Personal Records Engine
Converts extracted document information into useful, persistent relational records:
- **Subscriptions**: Tracks provider, recurring price, frequency, payment status, next renewal date, notes, and supporting invoices.
- **Bills**: Provider, due date, amount, currency, billing frequency, payment status, and linked invoice.
- **Warranties**: Product, manufacturer, purchase date, duration, expiration date, and linked receipt.
- **Assets**: Item name, category (Electronics, Vehicles, Real Estate), purchase price, warranty, and receipts.
- **Important Dates**: Title, due date, description, related record, and reminder settings.

### 3. Timeline & Smart Reminders
- **Multi-State Timeline Views**: Chronological views for **Upcoming**, **Overdue**, **Completed**, and **Monthly Calendar**.
- **Reminder Controls**: Set dates, customize priority (`LOW`, `MEDIUM`, `HIGH`, `CRITICAL`), mark complete, snooze (e.g. +3 days), or dismiss.
- **AI-Generated Suggestions**: Identifies meaningful dates in approved records and suggests reminders for user approval with one click.
- **Scheduled Background Processing**: Server-side cron jobs scan overdue reminders and dispatch real-time alerts.

### 4. Lifekeeper AI Life Assistant (`/chat`)
- **Grounded RAG Pipeline**: Answers questions by retrieving authenticated user context, database records, and semantic document chunks.
- **Zero Hallucination Guardrails**: Prompts are sandboxed inside `<untrusted_vault_data>` boundary tags. If data does not exist in the vault, the assistant politely declines.
- **Clickable Source Citations**: Every answer cites original documents or records (e.g. `[Source: 'AppleCare_Receipt.pdf']`).
- **Safe AI Tool Execution**:
  - `search_documents`: Multi-tenant semantic and keyword search.
  - `search_records`: Cross-entity personal record querying.
  - `get_upcoming_reminders`: Real-time timeline lookup.
  - `calculate_subscription_spending`: Monthly/annual breakdown and duplicate detection.
  - `create_reminder` / `update_record`: **Requires explicit human confirmation** via interactive action cards before modifying data.

### 5. Notion-Style Plate.js Rich Text Editor
- **Full WYSIWYG Document Editor**: Built on Plate.js (Slate.js) with block formatting, slash commands (`/`), and markdown shortcuts.
- **Rich Media & Formatting**: Support for KaTeX math formulas, code blocks with syntax highlighting, callout alert cards, tables, emojis, and inline comments.
- **AI Copilot Integration**: Real-time AI autocompletion, text generation, tone adjustment, and summarization directly in the editor.

### 6. Global Command Palette (`Ctrl+K` / `⌘K`)
- **Unified Search Palette**: Instantly searches across documents, document contents, subscriptions, bills, warranties, assets, and important dates.
- **OS-Adaptive Keybindings**: Automatically detects client OS, rendering `Ctrl+K` on Windows/Linux and `⌘K` on macOS.
- **Full Keyboard Navigation**: Quick navigation with arrow keys (↑, ↓) and Enter.

### 7. Stripe Billing & Metered Usage Guard
- **Tiered Subscriptions**: Managed plans (`STARTER`, `PRO`) with dynamic limits on monthly AI queries, document storage, and API calls.
- **Usage Guards**: Pre-flight verification before AI execution to prevent quota overruns.
- **Stripe Integration**: Automated checkout, customer portal management, and webhook reconciliation (`/api/v1/webhooks/stripe`).

### 8. Security, Audit Logs & GDPR Compliance
- **Strict Multi-Tenant Isolation**: Every database query is strictly scoped by `organizationId: user.organizationId` and `deletedAt: null`. Cross-tenant data access is impossible.
- **Immutable Audit Logs**: Tamper-evident activity logging for all document views, downloads, exports, and profile changes.
- **GDPR Data Portability & Right-to-be-Forgotten**:
  - Full vault data export (`/api/v1/account/export`) as a structured ZIP file.
  - Soft-delete account deletion with a 30-day grace period and background purge worker (`/api/v1/cron/hard-delete`).
- **Cryptographic Sharing**: Secure, time-limited document sharing links with signed tokens and optional password protection.

---

## Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend Framework** | Next.js 15 (App Router, Server Components, Server Actions) |
| **Client UI & Animation** | React 19, Tailwind CSS, Radix UI Primitives, Framer Motion, Lucide Icons |
| **Rich Text Editor** | Plate.js (Slate.js), KaTeX Math, Prism Highlighting |
| **State & Data Fetching** | TanStack React Query v5, Zustand, useDebounce |
| **Database & ORM** | PostgreSQL, Prisma ORM v6 with connection pooling |
| **Vector Search Engine** | Pinecone & Pgvector (Hybrid RRF Search: BM25 + Dense Vectors) |
| **AI Models & SDKs** | Vercel AI SDK, Google Gemini 1.5/2.5, OpenAI GPT-4o, Anthropic Claude |
| **Document Processing & OCR** | Tesseract.js, pdf-lib, pdf-parse, Docling API |
| **Object Storage** | Supabase Storage (Private S3-compatible encrypted buckets) |
| **Authentication** | Clerk Authentication & Next.js Edge Middleware route guards |
| **Background Jobs & Queues**| Inngest, Upstash Redis, ioredis |
| **Payments & Billing** | Stripe SDK, Stripe Webhooks, Metered Usage Tracker |
| **Testing Harness** | Jest, React Testing Library, ts-jest, @electric-sql/pglite (in-memory Postgres) |
| **Type System** | TypeScript 5 (Strict Mode), Zod Schemas |

---

## API Reference Overview

The platform exposes a comprehensive, RESTful API surface under `/api/v1/*`:

| Domain | Key Endpoints | Description |
| :--- | :--- | :--- |
| **Dashboard** | `GET /api/v1/dashboard/overview` | Aggregated metrics, activity radar, recent uploads, and AI insights |
| **Documents** | `GET, POST /api/v1/documents`<br>`GET, PATCH, DELETE /api/v1/documents/[id]`<br>`GET /api/v1/documents/[id]/download` | Vault CRUD, streaming upload, filtered pagination, RFC 5987 download |
| **Sharing** | `POST /api/v1/documents/[id]/share`<br>`GET /api/v1/shared/[token]` | Cryptographic time-limited public/private sharing tokens |
| **AI Assistant**| `POST /api/v1/ai/assistant`<br>`GET /api/v1/conversations` | Grounded RAG orchestrator, conversation history, and tool confirmation |
| **Records** | `/api/v1/records/subscriptions`<br>`/api/v1/records/bills`<br>`/api/v1/records/warranties`<br>`/api/v1/records/assets` | Full CRUD, sorting, filtering, and document cross-linking |
| **Reminders** | `/api/v1/reminders`<br>`POST /api/v1/reminders/[id]/snooze`<br>`POST /api/v1/reminders/[id]/complete` | Timeline deadlines, snooze, mark complete, AI suggestions approval |
| **Search** | `GET /api/v1/search/global`<br>`GET /api/v1/saved-searches` | Global command palette search, saved query prefetching |
| **Billing** | `/api/v1/billing/portal`<br>`/api/v1/billing/usage`<br>`/api/v1/webhooks/stripe` | Stripe customer portal, usage check, credit quota guards |
| **Audit & GDPR**| `/api/v1/audit-logs`<br>`POST /api/v1/account/export`<br>`POST /api/v1/account/delete` | Immutable compliance logs, full ZIP data export, account deletion |

---

## Getting Started

### Prerequisites
- **Node.js**: `v20.9.0` or higher
- **npm**: `v8.0.0` or higher
- **PostgreSQL**: Local Postgres or hosted Supabase database
- **Clerk Account**: For authentication keys
- **Supabase Account**: For private storage bucket credentials

### Environment Configuration
Copy `.env.example` to `.env.local` and configure your credentials:

```bash
cp .env.example .env.local
```

Essential variables:

```env
# Database Connections
DATABASE_URL="postgresql://postgres:[PASSWORD]@[HOST]:[PORT]/[DATABASE]"
DIRECT_URL="postgresql://postgres:[PASSWORD]@[HOST]:5432/[DATABASE]"

# Clerk Authentication
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY="pk_test_..."
CLERK_SECRET_KEY="sk_test_..."
CLERK_WEBHOOK_SECRET="whsec_..."

# Supabase Storage
NEXT_PUBLIC_SUPABASE_URL="https://[PROJECT].supabase.co"
NEXT_PUBLIC_SUPABASE_ANON_KEY="eyJhbGciOi..."
SUPABASE_SERVICE_ROLE_KEY="eyJhbGciOi..."
SUPABASE_STORAGE_BUCKET="documents"

# AI Model Providers
GEMINI_API_KEY="AIzaSy..."
OPENAI_API_KEY="sk-proj-..."
ANTHROPIC_API_KEY="sk-ant-..."

# Stripe Billing (Optional for Local Dev)
STRIPE_SECRET_KEY="sk_test_..."
STRIPE_WEBHOOK_SECRET="whsec_..."
```

### Database Setup & Seed

1. Generate Prisma Client and deploy migrations:
```bash
npx prisma generate
npx prisma migrate dev
```

2. Seed the database with sample categories, folders, and documents:
```bash
npm run db:seed
```

### Running Development Servers

Start the Next.js development server:
```bash
npm run dev:next
```

Or run Next.js and the Inngest background queue concurrently:
```bash
npm run dev
```

The application will be available at [http://localhost:3000](http://localhost:3000).

---

## Testing & Quality Verification

Lifekeeper includes a rigorous testing suite covering unit tests, integration workflows, and in-memory PostgreSQL regression testing.

```bash
# 1. Strict TypeScript type check
npm run type-check

# 2. Run the complete Jest test suite (77 tests across 10 suites)
npm test

# 3. Run multi-tenant regression tests against in-memory PGlite
npm run test:regression

# 4. Verify SQL migration consistency
npm run test:migrations

# 5. Production build check
npm run build
```

---

## Project Directory Structure

```
lifekeeper/
├── prisma/
│   ├── migrations/               # PostgreSQL schema migrations
│   ├── schema.prisma             # Database schema (User, Document, PersonalRecord, LifeReminder)
│   └── seed.ts                   # Initial seed data
├── public/                       # Static brand assets & icons
├── scripts/                      # Database verification, storage setup, and seed scripts
├── src/
│   ├── app/                      # Next.js 15 App Router
│   │   ├── (auth)/               # Clerk sign-in / sign-up routes
│   │   ├── api/v1/               # Secure RESTful API route handlers
│   │   ├── chat/                 # Grounded AI Life Assistant interface
│   │   ├── dashboard/            # Command center overview & metrics
│   │   ├── documents/            # Document vault, table/grid views, document inspector
│   │   ├── onboarding/           # Interactive first-time user tour
│   │   ├── records/              # Subscriptions, Bills, Warranties, Assets views
│   │   ├── reminders/            # Interactive timeline and calendar
│   │   └── settings/             # User profile, security, and data export
│   ├── components/
│   │   ├── assistant/            # AI chat components, citation pills, action cards
│   │   ├── dashboard/            # KPI stats, upcoming activity radar, AI insights
│   │   ├── documents/            # File upload dialog, document previewer, grid/table
│   │   ├── editor/               # Plate.js rich text editor and AI copilot toolbar
│   │   ├── layout/               # Shell wrapper, header, sidebar, navigation
│   │   ├── navigation/           # Global search dialog (Ctrl+K), notifications popover
│   │   ├── records/              # CRUD tables, dialogs, filters for personal records
│   │   ├── reminders/            # Timeline views, snooze dialogs, calendar widgets
│   │   └── ui/                   # Design system primitives (buttons, modals, badges)
│   ├── hooks/                    # Custom React hooks (search debounce, prefetch, theme)
│   ├── lib/
│   │   ├── ai/                   # Grounded RAG orchestrator, tools, embeddings, hybrid search
│   │   ├── billing/              # Stripe integration and usage quota guards
│   │   ├── db.ts                 # Prisma Client singleton
│   │   ├── documents/            # Serializers, file processors, response mappers
│   │   ├── file-processing/      # OCR, Tesseract, PDF parsers
│   │   ├── storage/              # Supabase private storage client and stream handlers
│   │   └── usage-tracking.ts     # Multi-tenant quota and credit tracking engine
│   └── proxy.ts                  # Clerk Edge Middleware route protection
└── tests/                        # Jest & PGlite regression test suites
```

---

## License

This project is licensed under the [MIT License](LICENSE).
