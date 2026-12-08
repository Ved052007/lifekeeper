# Phase 3 capture and evidence

## Architecture decisions

Both paths through `POST /api/v1/documents/upload` now use `captureDocument`. The Vault keeps its existing 200 response envelope and initially reports `QUEUED`. Inbox returns 202 with a new ID or 200 with the existing ID. The Inbox ID still hashes workspace plus original bytes. An archived duplicate returns 409. Vault uploads continue to create distinct documents. Both paths use the authenticated download URL.

A reservation records an opaque private object key before upload. Once storage succeeds, one serializable transaction validates the uploader again, inserts the document and attaches its queued capture. Storage writes use exclusive object keys. A capture that never commits remains eligible for cleanup, and the cleanup pass checks for a document referencing that key before removing anything. It makes a second pass after a grace period for late writes.

The relay leases due rows and uses the registered `document/inbox.requested` event for both paths. The minute scheduler recovers queued rows, expired delivery claims and expired extraction claims. Retries are bounded and eventually set a visible failure. Worker leases and the document's run ID fence stale work and duplicate events. A manual retry records a new run. The old Inbox producer event still works for rows queued before this release. Events and durable step results carry identifiers, counters and status only.

`document_captures` holds the immutable text, byte and text hashes, parser version, OCR and provider outcomes, PDF page ranges and field observations. An unambiguous literal match supplies a UTF-16 source span. Duplicate or unavailable quotes stay unverified. Plain text, images and OCR engines that omit coordinates can have character spans without page numbers. Original bytes are checked against the reserved digest before processing. Tenant-scoped `GET /api/v1/documents/[id]/intelligence?generation=<id>` returns a private snapshot. Use `generation=latest` to discover the latest recorded or backfilled snapshot. Archive and erasure revoke reads, and permanent document removal cascades to the snapshots.

New Vault approvals verify the generation shown to the user and write the review and linked records in the same transaction. Inbox approvals retain their run check. Captured documents require a verified text hash before embedding. Reanalysis invalidates previous embeddings. The basic, full and vector processing event names are retained. A bounded legacy backfill records old text as unverified and leaves the document and its review unchanged.

## Local evidence

The protected Phase 0–2 browser and route workflows passed on the final candidate using PostgreSQL via PGlite, Inngest Dev Server, Chromium, local private disk and synthetic Clerk identities. The Phase 3 replay exercised single-page and multi-page PDF text, TXT, DOCX, a real locally OCR'd PNG, an image-only PDF without a vision provider, corrupt input and unsupported media. It verified an exact expiry quotation from page 2, older-generation reads, duplicate and stale-event behavior, stale approval denial, two simultaneous approvals producing one reminder, two-tenant Inbox deduplication, and archive and permanent erasure.

The recovery replay seeded the persisted states left by interruption before dispatch, after delivery and during extraction, then ran the real reconciler. Each recovered to a single completed generation. An expired uncommitted storage reservation lost its orphan file and active originals stayed readable. This exercises the recovery states in a live local worker and database. A process-kill matrix across every hosted provider call, hosted Supabase consistency and real inference remain unverified. The synthetic content canary was absent from the sampled Next, Inngest and standalone logs.

Three local Inbox samples returned acknowledgements in 1,973 ms, 80 ms and 102 ms. Review was ready in 2,848 ms, 594 ms and 601 ms respectively. The first sample includes compilation and cold startup. These timings are trace evidence for the specific fixture, without claims about hosted latency.

## Release and rollback

Apply the additive migration before deployment. Confirm that Inngest registers `reconcile-document-captures` and that the private bucket allows the service role to write, read and remove the workspace's original key. Check worker and platform timeouts against the configured leases before relying on recovery timings.

External inference may repeat if a process is interrupted after the provider has accepted a call and before the result transaction commits. Once the transaction commits, replay skips extraction and the approval stays idempotent. The capture worker adds no usage charge. Hosted delivery, consistent object lifecycle, provider billing behavior and account-level purge remain release verification items.

Before reverting the worker, drain active capture runs and object cleanup, and preserve the additive table with its snapshots. A pre-Phase 3 Vault worker does not handle the new managed Vault capture events. Resume unfinished work on the Phase 3 worker or reopen the retained document through the older manual processing workflow. Existing originals and older extracted text remain readable.
