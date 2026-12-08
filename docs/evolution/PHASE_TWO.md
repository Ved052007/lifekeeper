# Phase 2 cleanup

Base `e96792e`. The input snapshot included the existing user overlays. The work stays compatible with the Phase 1 schema, privileges and approval model. Git checkpoints exclude existing changes in other paths and preserve the user's independent npm lock updates.

## Caller and data decisions

| Surface | Evidence and change | Compatibility and verification |
|---|---|---|
| Procurement matches and SAM.gov sync | The only tracked consumer of the cached matches route was `use-cached-data.ts`. Its usage demo was reached only from an unreferenced cache badge. Source and schedule searches found no SAM.gov worker or caller. | Existing API paths and methods return authenticated, private HTTP 410. Unauthorized callers keep their prior denials. There is no action on historical match rows. Unreferenced match cache entries expire at their existing TTL. No global cache is flushed. External traffic and schedules remain unverified. [Caller notice](../DEPLOYMENT.md#retired-procurement-endpoints) |
| Editor, competency selectors, replaced document screens and demo components | Traced static imports, re-exports, literal dynamic imports, CommonJS imports and TypeScript import types from application entry points and checked for non-module references in scripts, CI and configuration. The 356-file editor/UI group had zero retained callers. Additional standalone demo components had no callers apart from the showcase's archive preview. The landing links were the showcase's live entry points. | Removed the unused editor and fixture dependencies. Retained document and folder URLs, stored JSON, revisions, native download and preview readers, saved-search and conversation APIs, and editor AI API handlers. The old showcase URL redirects to the landing page. |
| Legacy authored content | The active Vault reads older `content.extractedText` and `content.sections` through `serializeDocument`. Virtual-document download reads the stored authored bytes. The pre-removal replay exercised both before editing the renderer set. | The same synthetic rich note must remain visible as escaped text in Chromium, preserve its section JSON and download byte-for-byte. The fixture verifies the same text/HTML representation on the legacy route, including the saved link in the exported text. Hosted variants and active-editor round trips were outside this test. |
| File processing | The former `DocumentFileProcessor` and `FileProcessingAdapter` shared no live callers. The obsolete adapter invoked methods removed from the Docling adapter. The running server and Inbox use `fileProcessor.processFileWithFallback` from `src/lib/file-processing/index.ts`. | Retired the orphaned adapters and standalone test script. Repaired the source suite against the real entry point with text MIME coverage, file input, text truncation, unsupported binary, empty text and a real PDF. Preserved server parsers and existing worker names. |
| Media API | Missing ImageRouter configuration previously generated an SVG fixture in a successful response. | The same route now returns 503 for an unavailable provider. The success path for a configured adapter remains. |
| Operational and fiscal data | A/B test results, provider metrics, billing and audit tables still have live service callers. The absence of a simple delegate call for BatchProcessing is insufficient to rule out external readers. | Preserve tables, writers, permissions, event names and deletion/retention policies. No DDL, backfill or data migration. Inspect traffic and retention ownership before any future removal. The historical billing and audit datasets were never queried for this cleanup. |
| Packages and source gates | The editor group had the remaining imports of Plate and its utility dependencies. Npm is the CI and release lockfile in tracked workflows. Bun remains available for environments outside that tracked inventory. | Removed 23 direct packages. Regenerated both locks without onboarding new dependencies. Expanded default Jest discovery to both roots and removed obsolete build exclusions for deleted paths. The whole-tree type gate remains visible. |

Rollback uses a scoped revert of the Phase 2 checkpoint. There is no data rollback. Until external callers are confirmed migrated, retain the authenticated 410 responses. If a retired importer must return, restore only the required contract or dependency and validate the saved-format reader first.

## Measured build artifacts

Compared the working-tree input and final cleanup snapshots on Windows with Node 24 and Next webpack, using the same local Google Fonts fixture. Gzip each emitted file separately and sum the bytes. Results describe the emitted static tree, with no inference about individual page loads or hosted compression.

| Measurement | Input | Cleanup |
|---|---:|---:|
| Packages in the actual clean Windows npm install | 1,529 | 1,436 |
| All emitted JavaScript, gzip bytes | 1,091,719 | 1,062,586 |
| All emitted CSS, gzip bytes | 36,956 | 28,434 |
| Showcase-only JS chunk, gzip bytes | 10,877 | 554 |
| Full build wall time, one sample in seconds | 116.1 | 121.7 |

The final build overlapped other checks, so the wall times are recorded as individual samples. Install and bundle reductions came from removing the editor's 23 direct dependencies and the showcase UI. No claims on interactive performance. The npm lock variants were regenerated from the committed baseline and the existing working overlay separately. All 31 unrelated per-package changes were preserved in the working copy. CI still requires npm. The regenerated Bun lock passed an offline frozen-lock validation. An actual Bun install/runtime remains unverified.
