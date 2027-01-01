# Verification and release risks

Production deployment remains blocked pending staging checks. The December 2026 review used synthetic data, local storage and provider test doubles. Repeat the [tests](README.md) against the revision you intend to deploy.

## Local results

| # | Journey | Observed local result | Evidence boundary |
| --- | --- | --- | --- |
| 1 | Sign-up and onboarding | auth-flow tests covered provisioning. Chromium completed six steps, recovered from a simulated upload 503 using the same PDF, saved completion and reached the dashboard. A malformed success did not advance the component test. | Hosted sign-up and session issuance unverified. |
| 2 | Multiple uploads | Chromium submitted two more files in the Vault. Database checks found three distinct completed records with extracted text including the original PDF. | Local storage and queue. |
| 3 | Extraction and indexing | PDF offsets, DOCX, scanned image fixtures, corrupt inputs, duplicate capture and two searchable generations passed. | Vector worker tests use doubles. Hosted indexing unverified. |
| 4 | Search | Found a short receipt behind 101 newer distractors. Foreign, archived, deleted and superseded evidence stayed out. | Local database. |
| 5 | Grounded questions | Distinct deductible quotations matched their source generations. Untrusted instructions did not change reminders. | Extractive answers and local learned evaluation only. |
| 6 | Open citations | Chromium followed a chat citation by keyboard, verified its document path and found 470.00 in the selected passage. Digest, page and offset checks passed. | Synthetic evidence. |
| 7 | Version comparison | Saved a linked policy comparison and checked overlapping terms, expiry boundaries, pending capture and stale edits. | Local API and browser. |
| 8 | Personal records | Created subscriptions over HTTP. A second workspace received 404. PATCH followed by GET persisted PAUSED. Bill conversion and reminder edits also persisted. | Local API and database. |
| 9 | Subscription spending | HTTP summary kept INR 850.25 separate from USD 10 per month on a USD 120 annual plan. Pausing removed USD from nonzero totals. Assistant checked EUR and USD rounding separately. | No live account or FX rates. |
| 10 | Confirm deadlines | Chromium retried approval after a simulated 503. Three deadlines persisted through edit. Five concurrent approvals inserted three reminders once. Stale, expired and revoked proposals failed closed. | Local queue and PostgreSQL. |
| 11 | Notification delivery | Six concurrent PostgreSQL workers produced one notification. Preference and retry paths covered by tests. | External transport and receipt unverified. |
| 12 | Archive and restore | Archived the uploaded PDF via PATCH, checked stored ARCHIVED state, restored via PATCH and compared ID, workflow, deletion flag and extracted text. Separate route tests covered revoked shares. | Local storage. |
| 13 | Reprocess failures | Unreadable upload persisted failure. Retry used a fresh run. Reconciliation recovered interrupted work and removed the orphan. Basic processing tests covered late writes and serialization failure. | Legacy basic route uses test doubles. |
| 14 | Evidence packs | Verified original ZIP bytes, absence of the redaction canary, rejection of same-length replacement with 409, role checks and stale revisions. | Local originals. |
| 15 | Delete and clean up | Permanent fixture deletion removed capture rows and prior generation access returned 404. Retrieval invalidated stale citations. | External storage and vector purge use doubles. |

## Known risks and fixes

| Priority | Cause and location | Disposition |
|---|---|---|
| P0 | auth.ts could return a deactivated user after provisioning. UserUpdateSchema passed unrecognized fields into a database write. | Guard identity and workspace after lookup and on write. Strict preferences. auth-flow and account-session passed. Hosted lifecycle open. |
| P1 | UTC formatting disagreed with profile days. Old delivery keys could suppress rescheduled alerts. Partial record edits reset channel defaults. | Scheduler, reminder and record services, schemas, UI, assistant and global search updated. Local dates, channel retention, metadata ownership and concurrent delivery tested. Real receipt open. |
| P1 | Processor logs contained document details. Superseded jobs could emit stale outcomes. Partial vector writes could outlive failed indexing. | Scoped worker, redacted errors and generation-specific cleanup. Processor and embedding tests passed. Provider cleanup and retention open. |
| P1 | Current-policy questions ranked future terms. | retrieval.ts filters clearly inactive terms. Remaining conflicts and generated claims need evaluation. |
| P1 | No hosted identity, restore, migration window, monitoring or cost evidence. | Block release pending isolated staging acceptance. |
| P2 | Advisory and lint debt. | 18 moderate, 3 low advisories and 1,931 warnings. Review by exposure without suppressing checks. |

## Staging checklist

- With a disposable workspace, schedule deletion and cancel from Profile. Confirm the login, records, original files and billing are unchanged. Run the purge after the original deadline and verify the cancelled request stays inactive. Test a separate overdue request, including provider failures and retry.
- Verify an archived document's old token fails on preview and download and stays unusable after restore. Edit an approved document, reload and compare the links. Inspect a JSON export against fixture counts and verify the exclusion of sharing credentials, file paths and other users' private collections.
- In Stripe test mode, enable the portal's subscription updates for the configured prices. Exercise abandoning confirmation, payment failure, successful confirmation, webhook retries and a single subscription with the expected item and quantity.
- Configure RESEND_API_KEY and REMINDER_EMAIL_FROM with a verified sender. Exercise opted-out, accepted, rejected and retried email and verify receipt independently. ACCEPTED records provider acknowledgment only. Previously simulated successes are not replayed automatically. Verify the scheduler runs for the intended workspace.
- Check calendar dates near midnight in two account time zones. An ambiguous date or a relative day without a known zone should prompt for clarification. Confirm that saved dates match the proposed calendar day.

Hosted Clerk, Stripe, storage, real mail, scheduled jobs, browser workflows and backups remain **UNVERIFIED**.

See the [deployment guide](../DEPLOYMENT.md) for provider configuration, backup and rollback requirements.
