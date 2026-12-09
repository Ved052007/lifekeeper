# Phase 7 capacity and independent release audit

This report records the original Phase 7 candidate. The later closeout of its dependency and TypeScript gates is recorded in [release completion](RELEASE_COMPLETION.md).

## Input checkpoint

The audit started from `e00eb3e9cee3cae130cf3d02f01112fd3b42f593` and the staged and unstaged overlays. `node scripts/evolution/phase-zero-snapshot.mjs phase-seven-input` copied 1,133 tracked working files. The snapshot manifest records the source and overlay hashes under `.cache/evolution/phase-seven-input-snapshot.json`. The snapshot excludes local credentials and user data. Phase 5 remains deferred. Phase 6 uses saved comparisons, explicit source review and existing reminder actions.

The baseline is Windows with Node 24.11.0 and npm 11.9.0. An offline lockfile install added 1,436 packages. Prisma generation initially failed when its checksum requests could not reach the network. Generation passed after specifying the previously downloaded Windows schema and query engines from the same Prisma engine package and commit. Next route type generation passed. The local fixtures use only synthetic tenants.

The live npm production audit reported 0 critical, 12 high, 16 moderate and 3 low findings. The first sandboxed request failed to reach the registry. The approved registry replay returned exit 1 with advisory data. The production audit gate remains open. Raw output is in `.cache/evolution/phase-seven-input-evidence/npm-audit.json`.

## Scoped application change

`src/app/api/uploadthing/route.ts` registered an old vendor upload flow whose `editorUploader` middleware returned a timestamp without checking workspace membership. The repository's callers were confined to that route, its re-export, and its orphaned hook. The canonical Documents and capture routes use their own authorization and storage paths. Hosted traffic to the legacy URL is UNVERIFIED.

The legacy route now returns a private HTTP 410 for GET and POST and directs clients to Documents. Removed the three unused modules and the direct `uploadthing` and `@uploadthing/react` dependencies. This change requires no database migration or data rewrite. The candidate lock starts from the user's working lock. npm and Bun lock updates kept the retained dependency versions. The clean candidate install added 1,421 packages, down from 1,436. The candidate audit reported 0 critical, 9 high, 15 moderate and 3 low findings. It still returned exit 1. The standalone production replay verified the retired responses and OCR from the packaged worker.

## Restore checkpoint

`node scripts/evolution/phase-seven-restore.mjs phase-seven-input` replayed the migrations through the original-hash constraint, backed up a synthetic reviewed pack and original, applied `20261209110000_evidence_source_reviews`, then restored and reapplied it. Both runs preserved the two selections and revision, redaction ranges and original SHA-256 digest. The database rejected an invalid stale reason and denied the browser database role access to the selections. An initial run exposed an invalid purpose in the fixture, which was corrected to the existing `POLICY` value. This rehearsal used disposable PGlite and synthetic file bytes.

## Local verification

| Command or check | Observed outcome |
| --- | --- |
| `node scripts/evolution/phase-zero-gates.mjs phase-seven-final prepare` and `build` | Exit 0 for both. Prisma 6.19.3 and Next.js 16.4.6 route types generated. The production build emitted 157 static pages and the standalone server. `PHASE0_PRISMA_SCHEMA_ENGINE` and `PHASE0_PRISMA_QUERY_ENGINE` accepted the pinned, previously downloaded engines. |
| `node scripts/evolution/phase-zero-gates.mjs phase-seven-final checks` | Build-scope types, lint, 450 Jest tests, the separate 190-test source replay, 23 Node regressions and all 18 migrations passed. Lint had 0 errors and 2,237 warnings. Whole-tree TypeScript exited 2 with the same 465 diagnostics after normalizing the snapshot paths. The aggregate exited 1. CI invokes build-scope types in `.github/workflows/validation.yml`. |
| `node scripts/evolution/phase-zero-standalone.mjs phase-seven-final --phase-seven` | Exit 0. All 18 probes passed, including runtime health, assets, signed-out route boundaries, the retired upload route and the original OCR fixture. Baseline probe assertions passed before Windows process cleanup stalled. The candidate harness falls back to signalling only the child it launched when `taskkill` fails. |
| `node scripts/evolution/phase-zero-policy-run.mjs phase-seven-final --phase-seven` | Exit 0. Local Inngest, synthetic identities and Chromium replayed the Phase 0–4 and 6 scenarios. All 20 Phase 6 HTTP cases passed. A removed account lost access to Records and Documents. A Stripe SDK-signed synthetic event recorded one completed lease, its replay left the record unchanged, and a request missing a signature returned 400. |
| Paired `phase-seven-capacity` and production visual recheck | All 384 warm HTTP samples passed across the two builds. Each initial combined run recorded an error when the signed-out landing was opened with a fixture identity and redirected. The corrected browser harness removed the fixture cookie for that route. The separate visual recheck of both emitted artifacts passed at both widths and measured the imagery. The Windows command sandbox initially prevented Chromium's renderer from starting. The approved loopback replay started it successfully. |
| Retained-record production smoke | A user created and reopened a manual EUR bill. The other workspace could not list it. Anonymous preferences access was denied, and invoices showed the expected disabled-provider response. The billing replay used an inert synthetic event, leaving actual billing and vendor delivery open. |
| `bun install --lockfile-only --frozen-lockfile --ignore-scripts --offline` in the lock trial and `git diff --check` | Exit 0. No retained npm dependency version changed. The original staged overlay hash matched the input checkpoint. |

### Retained workflow evidence

| Workflow | Evidence and boundary |
| --- | --- |
| Capture, extraction and recovery | Local PDF, OCR, DOCX, corrupt and unsupported inputs. Queue interruptions, duplicate dispatch, source pages, approval and private storage were replayed. Hosted storage, Docling and signing remain open. |
| Search, citations and answers | Tenant-scoped lexical search, current source spans, stale-source abstention and local answer generation. Workload samples used zero provider tokens. Phase 4's blinded holdout and real-provider subset remain open. |
| Records, reminders and comparison | Existing linked vehicle and reminder correction workflow, legacy records, manual bill, and saved comparison through normal routes. Phase 5's new reconciliation workflow is deferred. |
| Evidence review, ZIP and sharing | 20 cases exercised dates, revision conflicts, retained approvals, redaction, exact original digest and revocation. No synthetic private canary in redacted files or manifest. |
| Authorization and deletion | Synthetic editor, viewer, second workspace and platform roles were checked. Account revocation, scoped share revocation, archive and purge paths were exercised within the local fixtures. Account asset deletion and retry also passed in mocked storage tests. Hosted membership refresh, combined account erasure across storage/index/Redis/logs, and folder restore remain UNVERIFIED. |
| Settings and billing | Preferences authentication boundary, disabled invoice route, synthetic signed webhook and replay. Signed-in settings and invoice success against hosted services remain UNVERIFIED. |

## Capacity and visual measurements

Measured production Webpack standalone builds on the same Windows host with synthetic authentication, PostgreSQL 18.3 via PGlite, and loopback traffic. The small tenant had 12 documents, 16 generated bills, 8 warranties and 20 reminders. The large tenant had 720 documents, 480 bills, 440 warranties and 620 reminders. Each route and tenant ran one first-request sample, two warm-ups and eight measured requests at each of concurrency 1, 4 and 8 in each build. First request means the first request to that route in the fixture process. The eight-sample p95 is the slowest observation in its group.

| Tenant and route | Warm p95 before at 1 / 4 / 8, ms | Warm p95 after at 1 / 4 / 8, ms | Candidate p50 at 8, ms |
| --- | --- | --- | ---: |
| Small actions | 46.70 / 150.32 / 287.10 | 36.79 / 109.37 / 204.85 | 193.69 |
| Small insights | 29.91 / 87.05 / 161.38 | 31.87 / 70.68 / 138.21 | 130.57 |
| Small search | 68.97 / 121.58 / 296.23 | 26.04 / 66.16 / 143.60 | 95.27 |
| Small document evidence | 39.64 / 67.38 / 115.37 | 17.75 / 55.53 / 76.63 | 67.62 |
| Large actions | 112.70 / 302.44 / 661.64 | 88.79 / 211.72 / 404.37 | 404.15 |
| Large insights | 89.57 / 268.49 / 511.87 | 61.89 / 165.62 / 313.58 | 303.41 |
| Large search | 32.30 / 97.84 / 197.28 | 33.99 / 73.34 / 186.76 | 119.13 |
| Large document evidence | 43.44 / 94.30 / 190.71 | 44.77 / 84.92 / 162.36 | 156.35 |

Every measured capacity request passed. Large actions used 432 PostgreSQL statement calls per eight requests in both runs, including connection bookkeeping. Insights used 272, search 264 and document evidence 128. Large search responses had a median 8,395 JSON bytes in both builds. The large evidence lookup reported its 100-candidate limit. Representative large-tenant `EXPLAIN (ANALYZE, BUFFERS)` executions took 0.649 ms for the active reminder query, 0.380 ms for text candidates and 1.077 ms for the bill scan. The reminder and document queries used existing indexes. Repeated scans remain the principal action workload in this sample. The query cost and small, single-connection test do not justify a new index or persisted cache. Treat latency differences as local observations with coincident workload variation. Peak RSS for the standalone Next process was 343,432 KiB before and 339,024 KiB after. First-request, payload, raw statement and query plan records are in `capacity.json` for each snapshot.

For local regression checks at concurrency 8 on the large fixture, use p95 review thresholds of 850 ms for actions, 650 ms for insights and 250 ms each for search and document evidence. These thresholds round up from the baseline with headroom for local variation. Flag any failed sample or two consecutive warm runs above the threshold. Retain status, route, count, elapsed time, response bytes, peak memory and token totals in privacy-safe telemetry. Set hosted alerts after equivalent staging measurements with the deployed database and provider. Hosted alert delivery and upstream DB cancellation remain UNVERIFIED. Local providerless calls returned zero tokens and the worker replay exercised retry and recovery.

Packaged server output decreased from 116,779,605 to 116,286,456 bytes. The matching desktop and narrow Chromium samples used the same one-document fixture. At 390 px, route resource transfers were 348,604 → 347,707 bytes on first use, 340,111 → 339,220 for empty Documents, and 335,033 → 334,144 for populated Documents. At 1,440 px, they were 345,969 → 345,072, 413,025 → 412,200, and 405,310 → 404,487 bytes. The 81,802-byte first-use asset and 9,524-byte empty Documents asset loaded in their respective views. Populated Documents loaded neither editorial asset. For the paired visits, summed layout-shift entries without recent input remained within 0.0003 of their respective baseline. Screenshots and interaction evidence also cover 320, 390, 768 and 1,440 CSS pixels. Human comparative usability, physical mobile devices, screen-reader output and a complete keyboard-only server-mutation replay remain UNVERIFIED.

## Release and rollback

**Production release is BLOCKED.** The locally verified artifact is the `phase-seven-final` snapshot with its manifest and scoped working changes. Preserve that lock and use `npm run check:production-env` in an authorized staging environment. Compare the hosted schema and migration checksums, restore a private backup into a disposable staging copy, and repeat the two-tenant browser and worker drills with synthetic identities. Use [deployment instructions](../DEPLOYMENT.md) for environment, storage and scheduling contracts. No hosted environment was exercised during Phase 7.

Phase 7 adds no schema changes. Roll back the application artifact independently of the additive Phase 6 evidence-review migration, preserving review metadata and stored originals. If rollback restores the older upload adapter, enforce the retired route's 410 response in the routing layer during rollback. Restore database and private objects as a consistent pair only under the authorized restore plan. Compare row counts, evidence hashes and role boundaries on the restored copy before opening traffic.

| Priority | Open gate | Owner and next verification |
| --- | --- | --- |
| P0 | Nine high npm findings | Dependency owner. Review Prisma, `@prisma/config`, `deepmerge-ts` and `effect` as a group. Exercise matching clients, migration and standalone before changing the Prisma path. Verify workbook parsing before changing `exceljs` and `unzipper`. Test retained Inngest, OpenAI and Zod consumers through schema, streaming and billing fixtures before coordinating upgrades. Re-run the production audit. |
| P0 | Hosted identity, private storage, queue signing, backup restore and privacy erasure | Platform and database owners. Replay the two-tenant lifecycle on staging including membership refresh, consent, deletion across stores and logs, webhook delivery and retries. |
| P1 | Full-tree TypeScript still fails | Application owner. Repair the 465 inherited diagnostics and require the full gate to pass before closeout. |
| P1 | Phase 4 provider and blinded retrieval evidence | Retrieval owner. Run the real-provider synthetic subset, outage/cancellation path, token budgets and independent holdout. |
| P1 | Live billing and account settings | Billing and identity owners. Verify enabled invoices, subscription events, retry with hosted secrets, and persistent signed-in settings. |
| P2 | Physical-device and assistive-technology coverage, comparative usability, folder restore | Product and accessibility owners. Check mobile and desktop with real devices and screen readers, replay decisions by keyboard, confirm legacy folder restoration and compare evidence review against the earlier manual flow. |

Machine reports and screenshot evidence are under `.cache/evolution/phase-seven-input-evidence` and `.cache/evolution/phase-seven-final-evidence`. Run `node scripts/evolution/phase-zero-policy-run.mjs <snapshot> --phase-seven-capacity` with the pinned local socket, font and Chromium fixtures to reproduce the paired method. Phase 5 remains deferred with its participant study and integrated holdout recorded separately.
