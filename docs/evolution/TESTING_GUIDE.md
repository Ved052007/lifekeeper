# Lifekeeper testing guide

Test the release in three passes. Run the automated checks on the code you intend to ship, exercise the user workflows in Chrome, then verify the connected services on staging. The local browser has displayed the signed-in Document Vault and its file list. Upload is the first outstanding check on that running app. The isolated release candidate has a separate test record. [Release completion evidence](RELEASE_COMPLETION.md)

## Set up a test workspace

Use a disposable database and storage, made-up documents, and two test accounts in different workspaces. Use separate Chrome profiles for the two accounts. For local testing, open `http://localhost:3000/documents`. If the running dev server was started before the dependency changes, stop it, run `npm install` in the repository, then run `npm run dev`. For the local worker, run `npm run dev:inngest` in a second terminal when your app is configured to use local Inngest.

Use the [sample receipt](test-fixtures/sample-receipt.txt) for upload, search and redaction, and the [scanned receipt](test-fixtures/scanned-receipt.png) for OCR. For comparison, upload the [original policy](test-fixtures/policy-original.pdf) and [renewal policy](test-fixtures/policy-renewal.pdf). The two policies share the same test identifier. The expiry moves from December 31, 2026 to December 31, 2027, and the annual premium changes from USD 720 to USD 780. The receipt total is USD 24.70. Use `TEST-REDACT-ME` as the marker for the export check.

## Automated checks

Run these commands in a test checkout with its dependencies installed. Each command should exit successfully. Record the command and its error output if it fails.

```powershell
npm run type-check:all
npm run lint
npm test -- --runInBand
npm run test:regression
npm run test:migrations
npm audit --omit=dev --audit-level=high
npm run build
```

The Jest configuration includes both `tests/` and `src/`. `test:migrations` replays the migrations on a disposable database. For a repeatable capture-to-export browser test, use a fresh snapshot with the fixture settings in the baseline guide. The runner's `--phase-seven` mode replays tenant boundaries, worker recovery, the signed test webhook, and the evidence pack scenarios. The standalone runner's `--release-completion` mode also reopens a workbook from the emitted production artifact. [Fixture setup and commands](PHASE_ZERO.md)

## Manual feature checklist

Start with the first few rows on localhost. Use staging for scheduled delivery, externally hosted services, billing, and destructive lifecycle tests on disposable data.

| Area | What to do | Pass condition |
| --- | --- | --- |
| Landing, sign-in and onboarding | Open the landing page, sign in with your test account, complete onboarding if offered, then sign out and reopen Documents. | The signed-in user reaches the workspace. Signing out sends protected pages to sign-in. |
| Documents upload and preview | Click **Upload Document**, select the test receipt, wait for a result, find its filename in the list, then open it and download the original. Reload Documents. | The test file appears once in the expected workspace. Opening it gives the appropriate preview or download. The downloaded file matches the original. |
| Vault organization | Create a test folder, rename it, move the test file into it, switch between list and grid, then archive and restore the test file. | Search, folder contents and archive state agree after reload. The restored file and original bytes are present. Record folder restoration separately if your configuration offers it. |
| Capture, OCR and review | Upload the policy PDF and scanned receipt. Follow the status and open the Smart Inbox review. Correct an amount or date before approving. Exercise supported DOCX, XLSX, CSV and TXT inputs as applicable. | The status settles without a manual refresh loop. The receipt amount, dates and source text match the fixture. The corrected value persists. |
| Input and retry | Use a harmless unsupported file and a broken synthetic PDF. Exercise the retry button on a failed test job. Replay delivery using the disposable worker harness. | Errors explain what happened. A retry ends in a result or a clear failure. Replayed jobs produce no duplicate review or reminder. |
| Search and evidence-based answers | Search for the unique filename, a policy number, and receipt text. Filter results and follow one result. Ask the document assistant for a value found in the PDF and for a value that is missing. | Matches open their source. The supported answer links to the right passage. The missing answer states that the available evidence does not establish it. |
| Manual records and connections | Create and update a test subscription, bill, asset, warranty and important date. Link the receipt to an asset or warranty and open the related item. | Edited fields and links survive reload. Dates, amounts and currency stay correct. Both sides of a supported connection open the linked record. |
| Version comparison | Compare the two policy versions and reopen the saved comparison from Records. Inspect the old and new passages and the corresponding reminder. | Dates and differences refer to the correct versions. A reminder changes only through the existing user review and reminder action. |
| Needs attention and reminders | Open a pending item, inspect its source, then try snooze, resolve and undo where available. Create a reminder and check the date in the list or calendar. | The item moves to the expected state, its source remains reachable, and the reminder's due date is correct after reload. |
| Readiness and evidence packs | Create a test event or case, attach the policy, select one original and one reviewed text copy, mask the marker and download the ZIP. Then update a source or the incident date and reopen the pack. | Missing or stale evidence is clearly identified. Unaffected approvals persist. The ZIP contains the expected files and the masked text copy omits the marker. |
| Workspace isolation and sharing | Sign in with the second test account. Check that its list, search and records show its own fixtures. Test a view-only share for a disposable document in a signed-out window and revoke that share. | Private data remains scoped to its workspace. Shared access follows the configured permissions and ends after revocation. |
| Settings, privacy and account lifecycle | Update a test profile and a delivery preference. Reopen Settings after signing in again. In staging, run account export and deletion with a disposable identity and confirm the result against storage and background jobs. | Changes persist and the export belongs to the current account. The deletion run completes according to the configured retention and recovery behavior. |
| Notifications and jobs | On staging, run a due reminder through an approved test destination and exercise job recovery after a temporary worker interruption. | The reminder arrives once, at the expected time, with a link to the correct item. Interrupted processing recovers or records a retryable failure. |
| Billing, administration and logs | On staging, use Stripe test mode for checkout and invoices. Verify the resulting state and a repeated event. Compare ordinary member and platform-admin views and check operational logs and health. | Billing changes once. Role boundaries apply to settings and diagnostics. Operational views surface failures without including secrets or private document text. |
| Responsive layout and accessibility | Repeat upload, search, comparison and evidence export at narrow and desktop widths. Use the keyboard, 200% zoom and reduced motion. Repeat with a mobile device and screen reader for release. | Controls stay reachable, focus returns to a sensible place, errors are announced, and important actions remain understandable with images blocked. |
| Compatibility and recovery | Open the saved links and legacy records you intend to retain. Restore a synthetic database backup together with its private file store in staging. | Existing links still resolve or display the intended retirement state. Restored records keep their relationships, approvals and exact original bytes. |

Phase 5's new renewal reconciliation workflow is deferred. The checklist exercises the saved comparison and explicit reminder workflow. The [feature inventory](PRODUCT_DECISIONS.md#retention-and-migration-matrix) records the retained and retired surfaces.

## Environment variables

For local development, compare your existing `.env.local` against the repository's `.env.example`. Copy the template only when you are starting a new environment. Keep each environment's credentials in its own configuration. For staging and production, set variables in your hosting platform's environment settings. Restart the dev server after changing values. Rebuild hosted artifacts after changing browser-facing settings. `NEXT_PUBLIC_` variables are visible to the browser. Keep private keys and signing secrets server-side. [Template](../../.env.example)

### Localhost configuration

Use these settings for a disposable local environment. Replace the placeholder values with credentials from your test database and Clerk development instance. Keep the existing encryption key for any database that already contains encrypted settings.

```dotenv
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_API_URL=http://localhost:3000/api
DATABASE_URL="<test PostgreSQL connection URL>"
DIRECT_URL="<direct test PostgreSQL connection URL>"
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY="<Clerk development pk_test_ key>"
CLERK_SECRET_KEY="<matching Clerk development sk_test_ key>"
ENCRYPTION_KEY="<stable random secret of at least 32 characters>"
INNGEST_DEV=1
INNGEST_BASE_URL=http://localhost:8288
DOCLING_ENABLED=false
```

With a single unpooled local PostgreSQL connection, `DIRECT_URL` can use the same test URL as `DATABASE_URL`. The Inngest Dev Server handles localhost jobs. Run `npm run dev` in one terminal and `npm run dev:inngest` in another after saving the file. Check that Lifekeeper appears in the Inngest Dev Server at `http://localhost:8288`. [Inngest local development](https://www.inngest.com/docs/local-development)

Use the groups below when exercising the corresponding integrations. If Supabase storage settings are omitted in development, the capture path uses local private disk storage. Enable the Supabase group with a private `documents` bucket for the storage and permanent account-deletion tests. For Docling, set `DOCLING_ENABLED=true`, `DOCLING_SERVICE_URL=http://localhost:8001`, and `DOCLING_API_TOKEN` to the same secret used by the local service. With the service's Python dependencies installed, start it with `node --env-file=.env.local services/docling-api/start.mjs`. [Private document storage](../DEPLOYMENT.md#3-private-document-storage-setup)

For Stripe test-mode checkout, configure test prices for the plans you use. For the local webhook, run `stripe listen --all-snapshot --forward-to http://localhost:3000/api/v1/webhooks/stripe` with the Stripe CLI connected to your test environment. Put the signing secret printed by that listener in `STRIPE_WEBHOOK_SECRET`. [Stripe local webhook testing](https://docs.stripe.com/webhooks#test-locally-without-a-registered-url)

To test Clerk webhook delivery, point the Clerk development instance at an authorized reachable HTTPS test endpoint ending in `/api/v1/webhooks/clerk`. Put its signing secret in Lifekeeper's `CLERK_WEBHOOK_SECRET`. The normal sign-in test at localhost uses the two Clerk development keys above. [Clerk webhook development](https://clerk.com/docs/guides/development/webhooks/debugging)

| Group | Variables | When to configure |
| --- | --- | --- |
| Local URLs | `NEXT_PUBLIC_APP_URL=http://localhost:3000`, `NEXT_PUBLIC_API_URL=http://localhost:3000/api` | Use these defaults when testing at port 3000. Use the staging URLs in the staging deployment. |
| PostgreSQL | `DATABASE_URL`, `DIRECT_URL` | Use the test database for persistent records. The app uses the runtime URL and Prisma migration commands use the direct URL. |
| Clerk | `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, `CLERK_WEBHOOK_SECRET` | Use the first two from the same Clerk instance to test sign-in. Configure the webhook secret for hosted provisioning and delivery tests. |
| Private originals | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | Point these at the isolated storage project to test hosted uploads, private reads, deletion and restore. The service-role key is a server secret. |
| Workers and scheduled jobs | `INNGEST_EVENT_KEY`, `INNGEST_SIGNING_KEY`, `CRON_SECRET` | Configure these for hosted event delivery, signing and scheduled jobs. Register `/api/inngest` with the staging instance. Use the local worker for development. |
| AI and indexing | `GEMINI_API_KEY` or `GOOGLE_GENERATIVE_AI_API_KEY`, `PINECONE_API_KEY`, `PINECONE_INDEX_NAME` | Configure the relevant test providers for live extraction and indexing. The app can exercise its deterministic processing without a Gemini key. `OPENROUTER_API_KEY`, `OPENAI_API_KEY` and the Docling group enable additional paths when configured. |
| Billing | `STRIPE_SECRET_KEY`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, `STRIPE_WEBHOOK_SECRET`, `INTERNAL_API_KEY` | Configure the group with Stripe test-mode credentials for checkout, invoices and webhook tests. |
| Encryption, admin and cache | `ENCRYPTION_KEY`, `PLATFORM_ADMIN_CLERK_IDS` or `PLATFORM_ADMIN_USER_IDS`, `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` | Use a stable server-only encryption key of at least 32 characters. Allowlist the synthetic operator if testing admin screens. Supply both Redis settings if testing the Redis path. |

`npm run check:production-env` reads variables injected into the process. It checks required names, HTTPS URLs, live Clerk key prefixes, the encryption key length, and conditional billing and Docling configuration. Use it for the production configuration once those variables are injected. Test-key staging can exercise Clerk without meeting the live-key rule. Successful preflight still requires real sign-in, storage, workers and provider checks on staging. [Deployment and environment reference](../DEPLOYMENT.md#1-environment-variables)

## Record the result

Record the checked-out revision, environment, test case, expected result, actual result and evidence. Use **Pass**, **Fail**, **Blocked**, or **Deferred**. A useful bug report is `Documents upload · localhost · Fail · receipt visible after upload expected · error shown instead · time and synthetic filename`. A clean local build and passing browser checks establish local coverage. Close the hosted checks before release. [Remaining release gates](RELEASE_COMPLETION.md#release-boundary)
