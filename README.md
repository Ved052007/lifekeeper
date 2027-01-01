# Lifekeeper

Lifekeeper turns household paperwork into searchable records and reminders. Upload a policy, compare it with a renewal, and check the original wording before changing a deadline.

[Run locally](#run-locally) · [Architecture](docs/architecture.md) · [Testing](docs/testing/README.md) · [Deployment](docs/DEPLOYMENT.md)

## Try a policy renewal

The repository includes an [original policy](docs/testing/test-fixtures/policy-original.pdf) and a [renewal](docs/testing/test-fixtures/policy-renewal.pdf) with synthetic data.

1. Upload both PDFs to **Smart Inbox**. Review the extracted policy number and dates alongside the source text.
2. Open **Compare Versions**. The annual premium rises from USD 720 to USD 780 and the expiry moves from December 31, 2026 to December 31, 2027.
3. Check the renewal clause and update the reminder. Editing a document leaves the existing reminder in place until you change it.

The [usage guide](docs/usage.md) also covers receipts, recurring bills, document sharing and redacted evidence exports.

## Engineering highlights

| Problem | Implementation |
| --- | --- |
| Uploads can be repeated or interrupted | The [Inbox worker](src/lib/inngest/functions/process-inbox.ts) checks the active processing run before saving extracted data. A [recovery job](src/lib/inngest/functions/reconcile-captures.ts) handles interrupted captures. |
| Two versions of a policy can give different answers | [Search](src/lib/ai/assistant/retrieval.ts) combines text and identifier matches with optional vector retrieval. The reader can follow a citation back to the document. |
| A retry could create duplicate reminders | [Confirmation logic](src/lib/ai/assistant/write-intents.ts) checks the proposed action and its owner before committing a change. |
| Better retrieval can cost more time | An [offline comparison](docs/testing/retrieval.md) found that reranking increased latency without improving citation coverage on the synthetic holdout set. |

The app uses Next.js, React and TypeScript. Prisma connects to PostgreSQL, Clerk handles authentication, Supabase stores private files, and Inngest runs background jobs. An optional [Docling service](DOCLING_INTEGRATION.md) supports document extraction.

## Run locally

Use Node.js 24, npm, a disposable PostgreSQL database and Clerk test credentials.

```sh
git clone https://github.com/Ved052007/lifekeeper.git
cd lifekeeper
npm ci
```

Copy [.env.example](.env.example) to `.env.local`. Follow the [setup guide](docs/development.md) to configure storage and apply migrations to your development database. Start the app with `npm run dev` and the background worker with `npm run dev:inngest` in a second terminal. Open [localhost:3000](http://localhost:3000).

## Tests and deployment

Run these checks in an isolated environment with synthetic data.

```sh
npm test -- --runInBand
npm run test:regression
npm run test:migrations
npm run eval:retrieval -- --holdout
```

Production deployment remains blocked pending [staging verification](docs/testing/verification.md#staging-checklist), including hosted authentication, storage, notification delivery, billing and recovery.

[Contributing](CONTRIBUTING.md) · [MIT license](LICENSE)
