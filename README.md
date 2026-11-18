# Lifekeeper

> **Your life, organized and understood.**

[![Next.js 15](https://img.shields.io/badge/Next.js-15-black?style=for-the-badge&logo=next.js)](https://nextjs.org/)
[![React 19](https://img.shields.io/badge/React-19-blue?style=for-the-badge&logo=react)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-blue?style=for-the-badge&logo=typescript)](https://www.typescriptlang.org/)
[![Prisma ORM](https://img.shields.io/badge/Prisma-ORM-2D3748?style=for-the-badge&logo=prisma)](https://www.prisma.io/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-CSS-38B2AC?style=for-the-badge&logo=tailwind-css)](https://tailwindcss.com/)
[![Supabase](https://img.shields.io/badge/Supabase-Storage-3ECF8E?style=for-the-badge&logo=supabase)](https://supabase.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-forest?style=for-the-badge)](LICENSE)

**Lifekeeper** is an intelligent personal life administration platform and secure document vault. It transforms scattered PDFs, insurance policies, property deeds, health records, receipts, and subscriptions into a unified, encrypted, and indexed personal knowledge vault.

---

## Table of Contents

- [Overview](#overview)
- [Design System & Visual Language](#design-system--visual-language)
- [Key Features](#key-features)
  - [1. Document Vault](#1-document-vault)
  - [2. Dashboard & Command Center](#2-dashboard--command-center)
  - [3. Life Records & Asset Tracking](#3-life-records--asset-tracking)
  - [4. AI Insights & Deadlines](#4-ai-insights--deadlines)
- [Security & Architecture](#security--architecture)
- [Tech Stack](#tech-stack)
- [Getting Started](#getting-started)
  - [Prerequisites](#prerequisites)
  - [Environment Setup](#environment-setup)
  - [Database Initialization](#database-initialization)
  - [Running the App](#running-the-app)
- [Testing & Quality Verification](#testing--quality-verification)
- [Project Structure](#project-structure)
- [License](#license)

---

## Overview

Modern life administration is fragmented across paper files, desktop folders, email attachments, and web portals. When an emergency happens, a policy renews, or a tax deadline arrives, finding the exact clause, receipt, or deed is stressful and time-consuming.

**Lifekeeper** solves this by providing:
- **Centralized Document Vault:** Encrypted storage with multi-category indexing and structured previews.
- **Actionable Life Dashboard:** Real-time visibility into upcoming renewals, expiring warranties, and pending payments.
- **Deep Document Understanding:** Cross-links between documents, physical assets (vehicles, properties), and scheduled life reminders.
- **Calm, Editorial Design:** Warm, distraction-free consumer SaaS aesthetics prioritizing clarity and trust.

---

## Design System & Visual Language

Lifekeeper adheres to a warm, editorial design language avoiding generic corporate AI gradients, neon highlights, and excessive glassmorphism.

| Token | Hex Code | Purpose |
|---|---|---|
| **Background** | `#F7F6F2` | Warm paper neutral foundation |
| **Surface** | `#FFFFFF` | Clean card and modal surfaces |
| **Primary Text** | `#242721` | High-contrast warm ink |
| **Secondary Text** | `#777A72` | Subtle secondary labels and hints |
| **Forest Green** | `#47634F` | Primary brand accent and active states |
| **Pale Sage** | `#E8EDE5` | Soft badges, chips, and selection rings |
| **Terracotta** | `#B9785C` | Due date urgency, alerts, and warnings |
| **Border Neutral** | `#E8E6DF` | Delicate dividers and structure borders |

- **Typography:** Editorial Serif headings paired with clean, accessible geometric sans-serif for body text and interfaces.

---

## Key Features

### 1. Document Vault
- **Multi-Format Uploads:** Supports PDF, JPG, JPEG, PNG, DOCX, XLSX, TXT, and CSV up to 50MB.
- **Genuine Upload Progress:** Byte-level upload progress tracking via `XMLHttpRequest.upload.onprogress`.
- **Dual View Modes:** Smooth toggle between responsive Grid Cards and dense Table List views.
- **Server-Side Filters:** Real-time search across titles and descriptions, category chips, tag filters, and multi-field sorting (`newest`, `oldest`, `name_asc`, `size_desc`).
- **Server-Side Pagination:** Efficient pagination controls with configurable page sizing to handle large vaults without DOM bloat.
- **Folder Navigation:** Nested folders with color identifiers, rename capabilities, and safe unlinking transactions.
- **Dedicated Document Previewer (`/documents/[id]`):**
  - Live PDF streaming embed (`<iframe>`/`<embed>`).
  - Direct image viewer for receipts and photos.
  - Structured document viewer with metadata and summary sheets.
  - Inline tag management (instant add/remove).
  - Cross-linked `LifeAsset` and `LifeReminder` relationships.
  - Secure downloads with RFC 5987 sanitized headers.

### 2. Dashboard & Command Center
- **Personalized Welcome:** Time-of-day greeting, current date, and priority status.
- **Real Database Metrics:** 8 parallel queries calculating exact document counts, storage usage, active subscriptions, pending reminders, and expiring warranties (no mock counters).
- **Upcoming Activity Radar:** Chronological timeline of approaching deadlines, payments, and expirations.
- **Deterministic AI Insights:** Contextual insights derived strictly from verified database records.
- **Global Search (⌘K / Ctrl+K):** Command palette with full keyboard navigation (↑, ↓, Enter), category pills, and quick action shortcuts.

### 3. Life Records & Asset Tracking
Structured domains tailored for personal and family life administration:
- **Financial & Taxes**
- **Insurance Policies**
- **Legal & Estate Directives**
- **Family & Identity Documents**
- **Real Property & Vehicles**
- **Receipts & Warranties**
- **Employment & Career**
- **Health & Medical**

### 4. AI Insights & Deadlines
- Automated renewal alerts for insurance and subscriptions.
- Expiration warnings for warranties, vehicle registrations, and identity documents.
- Integration entry points for contextual AI Q&A via `/assistant`.

---

## Security & Architecture

Security is engineered from the ground up to protect confidential personal records:

- **Strict Multi-Tenant Isolation:** Every document, folder, and activity query is strictly scoped by `organizationId`. Cross-tenant data access is blocked at both database and application levels.
- **Edge Middleware Route Protection:** Private routes (`/dashboard`, `/documents`, `/api/v1/documents`, `/api/v1/folders`) are authenticated at the edge with Clerk middleware before reaching server handlers.
- **Secure Server-Side Prefetching:** Dynamic server components verify user authentication and tenant ownership before rendering metadata to prevent SSR information disclosure.
- **Private Supabase Storage:** Document blobs are stored in non-public buckets and delivered exclusively through authenticated server streams.
- **Atomic Database Operations:** Multi-step operations (such as folder unlinking and deletion) execute within `prisma.$transaction` to eliminate orphaned records.
- **Header Injection & XSS Prevention:** Filenames in `Content-Disposition` headers are sanitized for ASCII safety and encoded using standard RFC 5987 formatting (`filename*=UTF-8''...`).

---

## Tech Stack

- **Framework:** Next.js 15 (App Router, Server Actions, Dynamic Server Components)
- **UI & Components:** React 19, Radix UI, Lucide Icons, Tailwind CSS
- **Database & ORM:** PostgreSQL with Prisma ORM
- **Authentication:** Clerk Auth
- **Storage:** Supabase Storage (Private Encrypted Buckets)
- **Background Jobs:** Inngest
- **Testing:** Jest, React Testing Library, ts-jest (329+ unit and integration tests)
- **Language:** TypeScript 5 (Strict Mode)

---

## Getting Started

### Prerequisites

- **Node.js:** v18.18+ or v20+
- **Package Manager:** `npm` or `pnpm`
- **PostgreSQL Database:** Local Postgres or Supabase instance
- **Clerk Account:** For authentication API keys

### Environment Setup

Copy `.env.example` to `.env.local` and configure your credentials:

```bash
cp .env.example .env.local
```

Key environment variables:

```env
# Database
DATABASE_URL="postgresql://postgres:[PASSWORD]@[HOST]:[PORT]/[DATABASE]"
DIRECT_URL="postgresql://postgres:[PASSWORD]@[HOST]:5432/[DATABASE]"

# Clerk Authentication
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY="pk_test_..."
CLERK_SECRET_KEY="sk_test_..."

# Supabase Storage
NEXT_PUBLIC_SUPABASE_URL="https://[PROJECT].supabase.co"
NEXT_PUBLIC_SUPABASE_ANON_KEY="eyJhbGciOi..."
SUPABASE_SERVICE_ROLE_KEY="eyJhbGciOi..."
```

### Database Initialization

Generate Prisma client and sync database schema:

```bash
npx prisma generate
npx prisma db push
```

*(Optional)* Seed demo Lifekeeper folders, documents, and reminders:

```bash
node scripts/seed-lifekeeper-vault.mjs
```

### Running the App

Start the development server:

```bash
npm run dev:next
```

Or run all services concurrently (Next.js + Inngest):

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Testing & Quality Verification

Run strict TypeScript typechecking:

```bash
npm run type-check
```

Run the complete automated test suite (329 tests across 43 suites):

```bash
npm test
```

Create an optimized production build:

```bash
npx next build --webpack
```

---

## Project Structure

```
lifekeeper/
├── prisma/
│   └── schema.prisma               # Database models (User, Document, Folder, LifeAsset, LifeReminder)
├── public/                         # Static assets & brand icons
├── scripts/                        # Database migration, storage setup, and seed scripts
├── src/
│   ├── app/
│   │   ├── (auth)/                 # Clerk authentication routes (sign-in, sign-up)
│   │   ├── api/v1/
│   │   │   ├── dashboard/          # Aggregated dashboard metrics & insights API
│   │   │   ├── documents/          # Document upload, CRUD, streaming download, pagination
│   │   │   └── folders/            # Folder management & atomic unlinking API
│   │   ├── dashboard/              # Lifekeeper Command Center Page
│   │   ├── documents/              # Document Vault & Document Detail (`[id]`)
│   │   ├── records/                # Life records & property asset views
│   │   ├── reminders/              # Deadlines, warranties, and milestones
│   │   └── subscriptions/          # Recurring services & billing cycles
│   ├── components/
│   │   ├── dashboard/              # KPI cards, activity radar, recent uploads, AI insights
│   │   ├── documents/              # Vault library, card/table views, upload dialog, previewer
│   │   ├── layout/                 # Lifekeeper shell, navigation wrapper, responsive containers
│   │   ├── navigation/             # Sidebar, header, ⌘K search dialog, notification popover
│   │   └── ui/                     # Lifekeeper design system components (buttons, badges, modals)
│   ├── lib/
│   │   ├── auth.ts                 # Clerk identity verification & user provisioning
│   │   ├── db.ts                   # Prisma client connection manager
│   │   ├── documents/              # Serializers, response mappers, update schemas
│   │   └── storage/                # Supabase storage download, upload, and path utils
│   └── proxy.ts                    # Edge middleware for route protection & public route rules
└── tests/                          # Automated unit and integration test suites
```

---

## License

This project is licensed under the [MIT License](LICENSE).
