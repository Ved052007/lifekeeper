# Phase 1 release controls

## Assistant approvals

The assistant route creates a server-owned approval for the exact operation shown by the application. An approval binds a native user, workspace, operation, payload, target revisions and a 15-minute expiry. The API supports three authenticated operations. `prepare_tool` validates the requested operation and resolves scoped targets. `confirm_tool` requires the approval ID, operation and reviewed arguments. `cancel_tool` durably revokes an unconsumed approval. Older conversation cards prompt for a fresh review.

The assistant and native records routes share the same write-role policy. The approval service verifies the current role and active organization inside the database transaction. Existing native writers validate the same fields, correct the same derived reminder and payment dates, and compare the stored `updatedAt` revision on the scoped update. Creation checks revisions of linked records and uses the existing native reminder creation service. Missing, revoked, expired, altered and stale approvals fail before a native write. Repeat accepts during the valid window reuse the stored result. A serialization retry covers competing accepts and rolls back the approval claim together with a failed native write.

An additive migration introduces `assistant_write_intents`. The table is private to the server, has actor and workspace foreign keys with cascading deletion, and indexes expiry lookup by actor and workspace. The service discards expired unconsumed proposals when the same actor prepares a new one. Completed decisions retain the exact approved data and a narrow result for subsequent reads. Legacy account export remains scoped and retains its existing response shape. Visibility of approval history in account export and end-to-end hosted erasure remain open for compatibility verification.

## Operational visibility and privacy

Global A/B metrics and provider credits require the canonical platform Clerk allowlist at the route and service. A/B aggregate reads and administrative experiment methods check the allowlist before querying the global cache or database. Variant and execution routes retain their own tenant-user validation for experiment participation. Successful and denied global reads carry private, no-store headers. A verified zero is preserved, and unavailable or invalid provider data is labelled unknown. The OpenRouter adapter reads its documented numeric credit and usage fields. [OpenRouter credit contract](https://openrouter.ai/docs/api/api-reference/credits/get-remaining-credits).

The inspected retrieval and analyzer logs omit raw queries, chunk previews, metadata, filenames and raw provider response bodies. The candidate removes the unused `CUSTOM_KEY` browser build mapping. Next.js CSP remains subject to browser compatibility checks before tightening. The Phase 0 replay continues to cover private source hashes, evidence ZIP redaction and share revocation. Archived-document denial, anonymous and tenant boundaries, and standalone account export denial were rechecked. Hosted account export, purge, storage and CSP deployment configuration remain UNVERIFIED.

## PDF rasterization worker

The authenticated `/extract-page-images` path limits inbound multipart bytes before parsing, imposes a 20-second upload deadline and releases the multipart spool before rendering. It accepts one active request per process. An input PDF may contain up to 200 pages and a request extracts at most 10. DPI is 72–200, with 4,096 pixels per dimension and 8,000,000 pixels per rendered page. Input and encoded output are capped at 16 MiB each. Rasterization runs off the event loop. Busy callers receive 503 with `Retry-After`. Corrupt inputs return a generic 422. This keeps memory governed even when page coordinates or uploaded bytes originate outside the worker. [PyMuPDF concurrency guidance](https://pymupdf.readthedocs.io/en/latest/recipes-multiprocessing.html).

`services/docling-api/requirements-page-images-test.txt` pins the verified rasterizer and ASGI test stack. The production worker now pins the parser-facing FastAPI, Starlette, multipart and PyMuPDF packages. Docling conversion is loaded on demand. Model conversion, model downloads and the Python 3.11 production image remain UNVERIFIED.

## Advisory disposition

The registry scan of the Phase 1 input found one critical and 13 high findings. The candidate aligns the Prisma packages at 6.19.3 and updates `cross-spawn` to 7.1.1 and `ws` to 8.23.0. The candidate registry scan reports zero critical and 12 high. Findings reflect package ranges. The run verified installation, application builds and the synthetic protected flows. [Windows `cross-spawn` advisory](https://github.com/advisories/GHSA-ghv9-86vm-4v8m) · [Related `cross-spawn` advisory](https://github.com/advisories/GHSA-w3gc-668g-rf8f) · [`ws` advisory](https://github.com/advisories/GHSA-37g9-w4hg-h9qr).

| Remaining dependency path | Release disposition |
| --- | --- |
| `prisma` → `@prisma/config` → `deepmerge-ts` and `effect` | Keep release blocked pending compatible CLI, config and runtime validation. `npm explain --omit=dev` shows the Prisma CLI retained through the client peer. Repeat schema generation and restore after changes. |
| `uploadthing` and `@uploadthing/react` → `@uploadthing/shared`, `effect` | Keep release blocked for the editor attachment path. The registry suggested a major-level package change. Verify callback authentication, private storage behavior and attachment compatibility before adopting it. |
| `exceljs` → `unzipper` | Spreadsheet ingestion remains in release review. Check parsers and archive handling before adopting replacements or changing the document format contract. |
| `inngest`, `openai`, `zod` | Queue, inference SDK and application validation appear in the remaining findings. Verify delivery, API compatibility and validation on focused updates. Hosted exposures remain unverified. |

## Migration and restore

1. Re-run Phase 0 protections with `node scripts/evolution/phase-zero-policy-run.mjs <snapshot> --phase-one`. The extra probes exercise the role matrix and simultaneous approvals through the real route handlers.
2. Run `node scripts/evolution/phase-one-restore.mjs <snapshot>` for the forward migration, rollback by restoring a synthetic database backup, and reapplication. It checks migration SHA-256s, role denials, indexes, row and relationship counts, the three legacy document-link constraints and original-file bytes from the local fixture store.
3. At staging, compare the deployed migration catalog and those same constraints in a restorable copy. The earlier three dangling associations require owner-reviewed dispositions before validation. Replay against that copy and verify private objects. Retain the additive table when reverting the application binary so completed approvals survive rollback. Restore a database copy only under the deployment team's recovery procedure.
