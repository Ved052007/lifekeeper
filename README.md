# Lifekeeper

[![Build and tests](https://github.com/Ved052007/lifekeeper/actions/workflows/validation.yml/badge.svg?branch=main)](https://github.com/Ved052007/lifekeeper/actions/workflows/validation.yml) [![License: MIT](https://img.shields.io/badge/license-MIT-386653)](LICENSE)

Lifekeeper is a personal document vault for policies, bills, receipts and warranties. Search by what's inside a file, check the passage behind an answer, and turn a deadline into a reminder.

[Demo](#demo) · [Run locally](#run-locally) · [Architecture](docs/architecture.md) · [Testing](docs/testing/README.md) · [User guide](docs/usage.md)

## Demo

[![Lifekeeper demo. Does my travel insurance cover skydiving? Open the 74-second walkthrough.](docs/demo/preview.png)](https://raw.githubusercontent.com/Ved052007/lifekeeper/main/docs/demo/lifekeeper.mp4)

**[Open the walkthrough](https://raw.githubusercontent.com/Ved052007/lifekeeper/main/docs/demo/lifekeeper.mp4)** · [MP4 file](docs/demo/lifekeeper.mp4) · 1 min 14 sec · Captioned, no audio

The sample certificate lists the travel dates and premium. It says nothing about skydiving. Lifekeeper finds the expiry date, then tells the user it couldn't verify coverage. The next step is to check the full policy for an adventure sports clause.

## Try a renewal

Use the [original policy](docs/testing/test-fixtures/policy-original.pdf) and [renewal](docs/testing/test-fixtures/policy-renewal.pdf) to try the workflow with fictional records.

1. Upload both PDFs to **Smart Inbox** and compare the extracted fields with the source text.
2. Open **Compare Versions**. The annual premium rises from USD 720 to USD 780. The expiry moves from December 31, 2026 to December 31, 2027.
3. Review the new date and update the reminder. Editing a document leaves existing reminders unchanged.

You can also [track recurring bills, link records and export redacted evidence packs](docs/usage.md).

## Engineering decisions

| Question | How Lifekeeper handles it |
| --- | --- |
| What happens if an upload stalls? | The [Inbox worker](src/lib/inngest/functions/process-inbox.ts) checks the active run before saving results. A [recovery job](src/lib/inngest/functions/reconcile-captures.ts) picks up interrupted work. |
| Can a folder search return unrelated files? | The assistant [separates folder names from search terms](src/lib/ai/assistant/tools.ts). If it can't identify the folder, it asks for clarification. [Tests](tests/vault-root-batch-reminders.test.ts) cover missing folders and follow-up questions. |
| What if someone clicks confirm twice? | The [confirmation handler](src/lib/ai/assistant/write-intents.ts) checks the actor and proposal state. In a [local concurrency test](docs/testing/verification.md#local-results), five simultaneous approvals created the three intended reminders exactly once. |
| Is a second ranking pass worth the delay? | On an [18-question synthetic holdout](docs/testing/retrieval.md), lexical search and learned reranking both reached 81.25% citation coverage. Median latency was 3.59 ms for lexical search and 120.15 ms with reranking. |

The [architecture guide](docs/architecture.md) traces a document through the Next.js and TypeScript app, PostgreSQL and Prisma, private Supabase storage, and Inngest workers. Clerk handles authentication. An optional [Docling service](DOCLING_INTEGRATION.md) supports document extraction.

## Run locally

Use Node.js 24, npm, a disposable PostgreSQL database and Clerk test credentials.

```sh
git clone https://github.com/Ved052007/lifekeeper.git
cd lifekeeper
npm ci
```

Copy [.env.example](.env.example) to `.env.local`. Follow the [development guide](docs/development.md) to configure storage and apply migrations to your development database.

Run `npm run dev` in one terminal and `npm run dev:inngest` in another. Open [localhost:3000](http://localhost:3000).

## Tests and deployment

Run the [test suite](docs/testing/README.md) with synthetic data in an isolated environment.

```sh
npm test -- --runInBand
npm run test:regression
npm run test:migrations
npm run eval:retrieval -- --holdout
```

Production deployment remains blocked pending [staging verification](docs/testing/verification.md#staging-checklist) of hosted authentication, storage, notification delivery, billing and recovery.

[Deployment guide](docs/DEPLOYMENT.md) · [Contributing](CONTRIBUTING.md) · [MIT license](LICENSE)
