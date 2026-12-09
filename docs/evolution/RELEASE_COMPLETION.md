# Release completion

## Dependency candidate

Continued from the Phase 7 workspace checkpoint. The public npm audit started at nine high findings. A package-lock-only trial upgraded application Zod to 4.6.7 and OpenAI to 7.71.0, pinned Prisma's configuration dependencies to `deepmerge-ts` 8.0.2 and `effect` 3.22.6, and pinned ExcelJS's `unzipper` dependency to 0.12.5. That candidate left two high findings on Inngest's nested Zod package. Inngest 3.54.2 declares Zod 4 as a supported peer. Resolving its package dependency to the same patched version yielded zero high and zero critical findings, with 16 moderate and three low findings. No lifecycle scripts ran during installation. The npm audit report is in `.cache/evolution/release-dependency-trial/npm-audit.json`.

The application uses Zod 4 directly. The pinned Inngest SDK still has internal imports of the compatibility API. Source review found its constrained collection in the locally supplied concurrency configuration. The SDK's event batch parser uses an unconstrained array. The package advisory count and reachable runtime code are separate observations. The OpenAI SDK, workbook parser, Prisma tooling and worker must pass the retained local workflows before the candidate is accepted. [Zod migration guide](https://zod.dev/v4/changelog)

## Type and compatibility work

Resolved duplicate audit exports and migrated Zod records, issue access, sparse enum maps and nested document defaults. Pricing edits and reminder channel patches preserve omitted fields. Removed abandoned procurement adapters, examples and government data loaders with unresolved models or missing files. Retired superseded error, upload-adjacent processing, OCR, notification and test-example scaffolding after inspecting the TypeScript import graph and references in tracked scripts. The active Jest suites and full-tree type scope remain in place. Repaired typed fixtures using the current provider, Stripe, document, record and reminder contracts. CI now includes `npm run type-check:all`.

The account cache previously called missing usage-tracker methods on both hits and misses. Removed the unreachable calls and added a regression that verifies an account-scoped miss returns the fetched value and a subsequent hit avoids another fetch. Account callers retain their existing API usage accounting.

The first corrected dependency tree passed the build-scope and full-tree TypeScript gates, lint, 451 Jest tests, 190 source tests, 23 regressions and 18 migrations. The production build and worker route compilation initially failed because Webpack tried to include `unzipper`'s optional S3 integration through ExcelJS. Lifekeeper processes workbooks from buffers. `next.config.mjs` now loads ExcelJS as a Node server external. The local worker registered and processed capture reconciliation after that change. The standalone smoke resolved ExcelJS from the emitted artifact and reopened a synthetic workbook.

## Production artifact and restore

`node scripts/evolution/phase-zero-gates.mjs release-completion build` exited 0. Webpack emitted 157 pages. `node scripts/evolution/phase-zero-standalone.mjs release-completion --release-completion` exited 0. All 18 probes, packaged workbook and OCR, public assets, health checks, signed-out guardrails and the retired upload responses passed. The packaged server grew from 116,286,456 to 118,849,279 bytes compared with the prior Phase 7 candidate. Static output grew from 3,663,528 to 3,701,186 bytes. These are artifact measurements. The paired throughput measurement belongs to the prior Phase 7 candidate.

`node scripts/evolution/phase-seven-restore.mjs release-completion` exited 0. Forward migration and restore/reapply preserved reviewed selections, redaction ranges, role restrictions and the original SHA-256 digest. No new migrations were introduced in this closeout. The final public registry audit exited 0 at the high threshold. The working, tested and audited npm lockfile hashes matched. Frozen Bun lock verification also passed.

## Browser and worker replay

`node scripts/evolution/phase-zero-policy-run.mjs release-completion --phase-seven` exited 0 after the package-boundary correction. All 20 evidence-review cases, the two-workspace workflow, extraction recovery, source retrieval, account revocation and synthetic signed webhook replay passed. The integrated browser report contains 16 screenshots across the tested widths. These checks used Chromium, PGlite, private local storage, local Inngest, synthetic Clerk identities and offline OCR. They leave hosted identity and job delivery unverified.

## Final local gate

`node scripts/evolution/phase-zero-gates.mjs release-completion checks` exited 0 on the refreshed candidate. Build-scope and full-tree TypeScript passed with zero errors. Lint passed, all 452 configured Jest tests and the separate 190-test source replay passed, and the 23 Node regressions and 18 migrations passed. The final advisory report confirms zero high and zero critical findings. Diagnostic logs are under `.cache/evolution/release-completion-evidence`. The original staged overlay hash matched the Phase 7 input. The verified artifact uses an isolated dependency install. The workspace's active development server uses the prior installed dependency tree.

## Release boundary

Production release remains BLOCKED on hosted verification. An isolated staging environment with synthetic identities and private storage has been requested. Hosted authentication and membership refresh, signed queue delivery, billing, real-provider retrieval and failure handling, privacy controls and backup restore remain open. The independent retrieval holdout, human comparative usability and physical-device and screen-reader checks also remain open. Phase 5 remains deferred. Local results use the workspace candidate whose source and lock hashes are recorded in `.cache/evolution/release-completion-snapshot.json`.

### Running local app smoke

Read-only HTTP checks against the user's `http://localhost:3000` returned 200 for the homepage, sign-in page, app and database health endpoints, and both editorial WebP assets. The signed-out `/documents` request redirected to `/sign-in` with HTTP 307. The Documents API returned HTTP 401. A later Chrome check confirmed that the signed-in Document Vault loaded and displayed its file list. Upload and processing remain unverified on this running server. [Manual test checklist and environment setup](TESTING_GUIDE.md)
