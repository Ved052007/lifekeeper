# Evolution audit execution state

## Checkpoint 1 — December 8, 2026

Baseline main at 7f3e04e with existing staged route, provisioning and auth changes plus unstaged lockfile, search, settings, assistant, audit, reminder and proxy edits. Audit the working tree. Preserve the index. Checkpoints are files under this directory.

Read the engineering plan, execution state, feature and release records, package scripts, build/test configuration and migration harness. The earlier release is blocked for hosted readiness. A subsequent configured database repair is historical evidence of drift. The existing locally configured database and upload directory may contain user data.

Next: inventory tracked files, trace real entry points through workers and persistence, compare results from isolated gates, then research alternatives and write product decisions and the handoff.

## Checkpoint 2 — engineering inspection

COVERAGE.md indexes the entire tracked tree. ASSESSMENT.md records manually traced workflows and independent checks. New findings include lost short-document chunks, a prefix fallback with weak grounding, unscoped experiment metrics, disconnected intake dispatch, expensive scans and a refreshed critical dependency advisory. Scope details and failed gates are in the assessment. Next: rank findings, finish competitor and retention decisions, then write and independently check the phased handoff.

## Checkpoint 3 — product and architecture decisions

PRODUCT_DECISIONS.md includes comparative research, adoption hypotheses, feature dispositions, retirement gates and navigation. TARGET_ARCHITECTURE.md specifies renewal reconciliation and evidence pack revalidation, including stop criteria. ISSUES.md indexes prioritized repairs, confidence and closure methods. Next: finalize build/lint evidence, write the independently executable phase prompt, check documentation links and verify the source/index boundary.

## Checkpoint 4 — handoff

Audit and product planning complete for the documented coverage. Read MASTER_IMPLEMENTATION_PROMPT.md for the executable eight-phase roadmap. ASSESSMENT.md contains actual source traces and command results; ISSUES.md contains A01–A19; PRODUCT_DECISIONS.md includes the feature matrix and primary research links; TARGET_ARCHITECTURE.md specifies the two product bets; COVERAGE.md is the per-path inventory. Existing docs/engineering remains the historical record. No application implementation phase has begun.

Remaining evidence: authenticated two-tenant browser replay, current hosted schema/restore, private storage, queue signing, real provider and billing/delivery workflows, installed Python worker capacity, representative retrieval quality and opt-in usability/retention research. Fresh standalone build passed; its sampled application routes did not pass synthetic runtime acceptance. Source coverage includes structural indexing; route-by-route manual/behavioral coverage is incomplete.

Exact resume action: upon authorization for implementation phase 0, inspect git status and both diffs, read the handoff and existing release records, recreate a clean candidate from the intended working lock and generated bindings, then run the synthetic two-tenant policy and standalone acceptance harness. Triage assistant write permissions, platform metrics and provider balances before exposing the candidate to staging users. Keep deployment blocked on the stated gates.

## Implementation Phase 0 — December 8, 2026

**PASSED for executable local baseline. Release remains BLOCKED.** [Harness, fixture setup and caller contracts](PHASE_ZERO.md). The run isolated the tracked files plus 24 staged and 14 unstaged paths. The source snapshot contains 1,436 files. It uses the working `package-lock.json` and excludes `.env.local`, local uploads, generated bindings and dependency directories. Further unrelated working changes arrived during the replay. The checkpoint preserves them, and the results refer to the original snapshot.

The setup used Node 24.11.0, npm 11.9.0, Next 16.4.6, React 19.3.0, TypeScript 5.9.2, AI SDK 7.0.128, Inngest SDK 3.54.2 and Tesseract 6.0.1. The working npm lock pins `@prisma/client` 6.15.0 and CLI 6.19.3. Fresh generation reported 6.19.3. `bun.lock` pins `@prisma/client` 6.19.3 and TypeScript 5.9.3. Bun CI parity is UNVERIFIED. CI uses npm. The native Docker daemon was unavailable. Isolated Prisma traffic used PGlite 0.5.8, PostgreSQL 18.3 over a loopback socket, and all 14 migrations. Git snapshot overlay SHA-256 values are `49feaee1660bbd913ad8efd3c72f1b015764c495184890add433a38b8f5b68b9` staged and `841940c1bb6ea78b0defac880da5970d94d293fc0ce5101d481f90e63641e649` unstaged.

### Commands and results

Gate commands ran inside `.cache/evolution/phase-zero`. The three `phase-zero-gates.mjs` modes recorded command, exit status, duration and log path. The snapshot and runtime scripts ran from the repository root.

| Command | Exit and outcome |
| --- | --- |
| `node scripts/evolution/phase-zero-snapshot.mjs phase-zero` | 0. Captured the candidate and its staged and unstaged digests. Initial Windows sandbox write returned EPERM. The authorized retry succeeded. |
| `npm.cmd ci --ignore-scripts --no-audit --no-fund --offline --cache ../../lifekeeper-loop16-npm-cache` | 1. Local registry cache lacked `undici-7.30.2.tgz`. |
| `npm.cmd ci --ignore-scripts --no-audit --no-fund --prefer-offline --cache ../../lifekeeper-loop16-npm-cache` | 0. Authorized registry retry installed 1,529 packages. Lifecycle scripts were deferred to explicit generation, matching CI. |
| `npm run db:generate` and `node node_modules/next/dist/bin/next typegen` | Both 0. Prisma 6.19.3 and Next route types generated. |
| `npm run type-check -- --incremental false --pretty false` | 0. Build-scope store, routes and UI passed. |
| `npm run type-check:all -- --incremental false --pretty false` | 2. 1,284 diagnostics, matching the audit. First diagnostic is unresolved `@lexical/react/LexicalComposer` in `src/components/blocks/editor-00/editor.tsx`. |
| `npm run lint -- --format json --output-file <evidence>/eslint.json` | 0. 1,289 files, 0 errors, 2,666 warnings. Same warning count as the clean-copy audit. |
| `npm test -- --runInBand --silent` | 0. 55/55 suites, 247/247 tests. Same as inherited configured suite. |
| `npm run test:regression` | 0. 23/23 tests. Same as inherited Node gate. |
| `npm run test:migrations` | 0. 14/14 migrations, browser role denials, atomic counters and feature constraints. |
| `node node_modules/jest/bin/jest.js --roots src --runInBand --silent` | 1. 10/12 suites, 175/198 tests passed. The same 23 failures remained in `ai-service-manager.test.ts` and `file-processing.test.ts`. |
| `npm run build` | 0. Webpack compiled in 115 seconds, generated 157/157 static pages and emitted standalone. The command elapsed 307,799 ms. Next inferred the original repo as the tracing root because of nested lockfiles, so the runner found `server.js` under the snapshot-relative path in the artifact. |
| `node scripts/evolution/phase-zero-inventory.mjs phase-zero` | 0. 183 API modules, 27 pages, nine queue workers, 49 Prisma models, two Prisma-managed SQL-only join tables and 14 migrations indexed. [Caller and data mapping](PHASE_ZERO.md). |
| `node scripts/evolution/phase-zero-policy-run.mjs phase-zero` | 0 on the final run. Six workflow groups passed across the recorded two workspaces. Chromium navigated to the comparison with Tab, Shift+Tab and Enter, saved history with Space, and produced eight screenshots. The dev run used the production build's local Latin fonts. |
| `node scripts/evolution/phase-zero-standalone.mjs phase-zero` | 0. Booted emitted `server.js` using the regular Clerk proxy with dummy keys. Landing, JS chunk, web manifest and database health returned 200. Inbox page redirected with 307. Inbox and account export APIs returned 401. OCR used four traced WASM assets and the bundled worker to recognize the synthetic PNG. |
| `node --check` for `scripts/evolution/*.mjs` and `node node_modules/eslint/bin/eslint.js scripts/evolution --format json` | 0. All nine scripts parsed and linted with zero errors and warnings. |
| `node --import tsx` with `DocumentChunker.chunkDocument` on A03 fixtures | Process exit 0. Behavioral defect reproduced. The 39-character receipt yielded zero chunks. Only one of two chunks from the 8,550-character policy text matched the recorded source offsets. |

The policy probes initially failed on Windows preload path quoting, the cold Chromium navigation timeout, and an incorrect 404 expectation for the foreign original route. The final runner copies runtime files only, uses the documented original-download denial, and gives cold navigation time to compile. The added comparison save probe timed out with Enter and passed on the repeat with native Space activation. The API workflow and evidence assertions passed on the final run. Keyboard coverage spans the comparison link and save control.

### Baseline measurements and artifacts

| Measurement | Final sample |
| --- | --- |
| Upload acknowledgement and review-ready | Earlier version 3,696 ms and 5,339 ms. Renewal 154 ms and 837 ms. Second tenant 148 ms and 776 ms. Review-ready is the first positive response after polling every 400 ms. The earlier request includes first route compilation. |
| Local lexical lookup | One labelled query with two relevant policies, two returned, and no foreign result. Precision and recall in the first five were both 2/2. First request 2,283 ms, warm median 135 ms across five reads. PostgreSQL counted 33 statements per request, including authorization and rate-limit work. |
| Worker and provider boundaries | Peak of the sampled Next processes executing the Inbox worker was 2,794,624 KiB, including webpack and rendering. Standalone OCR process peak was 126,964 KiB. OCR recognition took 240 ms and initialization plus recognition took 724 ms. The dev runtime blocked two external global fetch attempts. It recorded zero model calls and tokens for the local heuristic path. Hosted inference cost and Docling-only RSS are UNVERIFIED. |
| Artifact size and HTTP timings | 116,969,722 packaged bytes including 3,818,489 bytes of static assets and 1,911,967 public bytes. Standalone readiness took 2,746 ms on the verification host. First landing response took 186 ms and the three warm responses took 30, 23 and 24 ms. |
| Evidence contents | 1,831-byte ZIP with summary, redacted policy text and one original PDF verified by SHA-256. Owner original stayed readable after anonymous share revocation. |

Screenshots cover two surfaces at each width. The sampled document widths stayed within the viewport and Chromium reported zero uncaught page exceptions. [320 px Inbox](phase-zero/review-320.png) · [390 px Inbox](phase-zero/review-390.png) · [768 px Inbox](phase-zero/review-768.png) · [1440 px Inbox](phase-zero/review-1440.png) · [320 px comparison](phase-zero/comparison-320.png) · [390 px comparison](phase-zero/comparison-390.png) · [768 px comparison](phase-zero/comparison-768.png) · [1440 px comparison](phase-zero/comparison-1440.png).

The snapshot manifest lives at `.cache/evolution/phase-zero-snapshot.json`. Structured timings, inventory, gate exits and synthetic logs live at `.cache/evolution/phase-zero-evidence`. The checked-in harness regenerates them. Original staged and unstaged overlay paths were verified byte-for-byte by their Git diff digests after the run.

### Open failures, owners and boundaries

| Issue | Severity and proposed owner | Reproduction or next evidence |
| --- | --- | --- |
| A02 production advisories and Prisma skew | P0 release, dependencies and infrastructure | The audit on the same working lock recorded one critical and 13 high findings. Phase 0 ran `npm ci` with audit disabled. Registry freshness is UNVERIFIED. Phase 1 should map and triage affected paths, then re-run the baseline for changes. |
| A10 full TypeScript and source Jest | P2 maintainability, frontend editor and service owners | Re-run the two failing commands above. Start with the missing Lexical module, the OpenAI priority assertion at `src/lib/ai/__tests__/ai-service-manager.test.ts:333`, and `src/lib/file-processing/__tests__/file-processing.test.ts`. The exact diagnostics and failures are retained in individual logs. |
| A03 short-text and offset defects | P1 retrieval, search and document intelligence | Re-run the two chunk cases above. Semantic retrieval, generated citations and hosted provider quality are UNVERIFIED. |
| Direct download scope response | P2 API behavior, document access owner | The cross-tenant original route returned 403 `Access denied` while Inbox and comparison returned 404. The harness pins those actual contracts and verifies zero original bytes delivered to the foreign caller. |
| A01, A17 and A18 | P0 release, assistant and operational access owners | Source-confirmed metrics, assistant approval and provider balances remain in Phase 1 scope. This run exercised the separate platform organization directory. |
| Hosted staging | P0 release, infrastructure and service owners | Real Clerk, private Supabase storage, signed Inngest delivery, provider, billing and notification traffic, native hosted PostgreSQL schema, migrations and restore, Docling worker capacity, account purge and holdout retrieval are UNVERIFIED. The installed SDK, synthetic route results and isolated Postgres migration replay establish local behavior. |

**Exact next action after authorization.** Recheck the current HEAD and overlay hashes, rerun the policy, browser, project checks and standalone smoke on the intended Phase 1 input, then address the assistant write boundary and platform metrics and provider balance visibility. Carry forward the two inherited failing gates and the hosted verification gaps.

## Implementation Phase 1 — December 8, 2026

**PASSED for isolated implementation and verification. Production release remains BLOCKED.** [Controls, caller contracts, advisory disposition and restore procedure](PHASE_ONE.md). The protected input snapshot was cut from `e2f689c` and both working overlays. Its 55 configured Jest suites, 23 Node tests, 14 migrations, build, signed-out standalone smoke, and keyboard policy replay passed again. Full types and the source Jest suite reproduced their Phase 0 failures. The workspace history changed independently to `f9efcec` during the phase. The Phase 1 checkpoint was projected onto the current HEAD while preserving existing staged and unstaged changes. Verification used the isolated candidate with those user overlays present.

### Observed acceptance

| Area | Evidence |
| --- | --- |
| Assistant role and scope | The real route accepted a viewer's reader request, denied viewer writes, rejected foreign and same-workspace different-actor approvals, rejected missing durable IDs and changed arguments, and rejected a role demotion before confirmation. |
| Durable approvals | Parallel accepts and a later retry returned the same reminder ID and created one row. Cancelled and expired approvals produced no native record. A native edit made an outstanding approval stale. Two accepts of a fresh record edit yielded the same result and persisted the approved due date and zero lead time. |
| Platform reads | Owner, editor, viewer and foreign actors received 403 for global metrics and provider credits. The platform actor read one seeded aggregate. Mocked data-layer assertions verified denial before cache, database and provider calls. Mocked upstream data preserved a verified zero and reported unknown on failure. |
| Protected workflow replay | Six Phase 0 workflow groups passed on the final candidate. The synthetic original retained its hash after evidence export and revocation. The archived document remained hidden. Chromium navigated and saved the comparison by keyboard and captured both surfaces at four widths. |
| Worker | Five ASGI tests passed with the pinned Python 3.14 test stack and real PyMuPDF rasterization. Both declared and streamed over-limit bodies were rejected. Timeout released the slot, health stayed available during a render, spool data was absent while rendering, and the next valid request passed. |
| Migration | A synthetic PGlite backup supported forward migration, restore and reapply. Record and relationship counts, legacy link validation, server-only grants, three approval-table indexes and local original bytes matched the fixture. |

### Commands and outcomes

The candidate used Node 24.11.0, npm 11.9.0, Next 16.4.6 and aligned Prisma client, generator and CLI 6.19.3. Browser and queue verification used synthetic Clerk identities, two local workspaces, PostgreSQL 18.3 via PGlite, Inngest Dev Server, and the private disk adapter. Prisma and Next generation and all standard Node gates ran inside the isolated checkout.

| Command | Exit and outcome |
| --- | --- |
| `node scripts/evolution/phase-zero-snapshot.mjs phase-one-input` | 0. Saved original staged and unstaged overlay digests and 1,452 tracked files. The candidate used a separate temporary Git index and the working versions of the Phase 1 files. |
| `npm ci --ignore-scripts --no-audit --no-fund --prefer-offline --cache ../../lifekeeper-loop16-npm-cache` | 0. Installed 1,529 packages in the candidate using the locked set. |
| `node scripts/evolution/phase-zero-gates.mjs phase-one-candidate prepare` | 0. Generated Prisma and Next route types. |
| `npm run type-check -- --incremental false --pretty false` | 0 on final runs. An early non-strict build-scope diagnostic on the revision object was corrected. |
| `npm run type-check:all -- --incremental false --pretty false` | Nonzero. Final rerun matched all 1,284 inherited diagnostics after normalizing checkout paths and source line positions. Three temporary diagnostics in the new Clerk test double typing were corrected. |
| `npm run lint -- --format json --output-file <evidence>/eslint.json` | 0. 1,303 files, zero errors, 2,656 warnings. |
| `npm test -- --runInBand --silent` | 0. 56/56 suites and 252/252 tests. Focused assistant, audit and platform run passed 16/16. |
| `npm run test:regression` and `npm run test:migrations` | Both 0. 23/23 Node regressions and 15/15 migrations including server-only approval storage. |
| `node node_modules/jest/bin/jest.js --roots src --runInBand --silent` | 1. 23 inherited failures and 175 passes across 12 suites, matching the Phase 1 input. |
| `npm run build` | 0. Final production build including route types and standalone emitted successfully. Elapsed 74,148 ms. |
| `node scripts/evolution/phase-zero-policy-run.mjs phase-one-candidate --phase-one` | 0 twice. Six protected workflow groups and five authorization groups passed. The final repeat used the local fonts from the production build. |
| `node scripts/evolution/phase-zero-standalone.mjs phase-one-candidate` | 0. Public assets and database health responded, signed-out access behaved as expected, and traced OCR recognized the exact synthetic premium. Standalone readiness 3,125 ms and OCR recognition 193 ms in this sample. |
| `python -m pip install --target .cache/evolution/phase-one-parser --no-deps --only-binary=:all: --retries 0 --disable-pip-version-check -r services/docling-api/requirements-page-images-test.txt` and `python -S -m unittest discover -s services/docling-api -p 'test_page_images.py' -v` | Both 0. Five isolated worker tests passed. An initial malformed-PDF run exposed a Windows file lock. Reading the bounded multipart object and closing its spool before rendering fixed cleanup and the error response. |
| `node scripts/evolution/phase-one-restore.mjs phase-one-candidate` | 0. Replayed, backed up, applied, restored and reapplied on a disposable PGlite instance. |
| `npm audit --omit=dev --audit-level=high --json --fetch-retries=0` and `npm explain --omit=dev` on the affected paths | Registry exit 1 before and after. Reported critical/high changed from 1/13 to 0/12 following the `cross-spawn` and `ws` updates. Prisma skew was removed. Remaining findings block release. |
| `node --import tsx` with a synthetic chunk canary | 0. The canary appeared in none of the four logger calls while chunking the repeated fixture. |

Machine evidence lives under `.cache/evolution/phase-one-input-evidence` and `.cache/evolution/phase-one-candidate-evidence`. Registry JSON, the final full-type output, and the snapshot manifests live in `.cache/evolution`. The original 14 migration files were preserved.

### Release gates still open

- **A02, P0 release.** Twelve high npm findings remain. The dependency and infrastructure owners need compatibility-verified dispositions. [Triage table](PHASE_ONE.md#advisory-disposition).
- **A07, P1 data and release.** The fresh migration catalog validated the three legacy constraints in the synthetic fixture. The documented hosted dangling associations, catalog drift and restorable private-storage copy remain UNVERIFIED. No access to a restorable staging copy was established during the run.
- **Hosted services, P0 release.** Real Clerk claims and refresh, private Supabase objects, signed Inngest delivery, hosted provider status, billing and notifications, Docling model conversion, the Python 3.11 deployment image, live account export and deletion, and Bun install parity remain UNVERIFIED.
- **A10 and A03.** Retain inherited TypeScript and source Jest failures for Phase 2 and the retrieval quality work for Phase 4.

**Resume after authorization.** Recheck the candidate and current overlays, then start Phase 2 with the release and hosted evidence gates carried forward.

## Implementation Phase 2

**PASSED for the scoped cleanup and local verification. Production release remains BLOCKED.** [Removal and compatibility decisions](PHASE_TWO.md). Started from `e96792e` plus the working overlays. Retired the fake procurement response, disconnected editor, old document screens, public design showcase and orphaned file-processing adapters. Unavailable media generation now returns 503. Preserved existing URLs for retired routes, legacy document data and readers, the retained provider path, and all data schemas. Default Jest now discovers both `tests/` and `src/`. The build configuration dropped obsolete exclusions without adding any.

| Command or check | Observed outcome |
| --- | --- |
| `node scripts/evolution/phase-zero-snapshot.mjs phase-two-input` and `phase-two-final` | Both succeeded. The runner's new test helper was explicitly copied into the candidate and hashed. Prior staged and unstaged work was captured as input without resetting it. |
| `npm ci --ignore-scripts --no-audit --no-fund --offline` with the existing isolated npm cache | Passed for both the input and final working lock. Regenerated lock validation also passed with `npm ci --dry-run` for the checkpoint lock and `bun install --lockfile-only --frozen-lockfile --ignore-scripts --offline`. |
| `node scripts/evolution/phase-zero-gates.mjs phase-two-input prepare` | Prisma download was initially blocked. The approved retry generated Prisma 6.19.3 and Next route types. The candidate likewise required approval to finish engine/checksum access. |
| `node scripts/evolution/phase-zero-gates.mjs <snapshot> build` | Both input and final passed and generated 157 static pages. An initial input build hit a Windows Prisma file lock during the browser run. Repeating after that process closed succeeded. |
| `node scripts/evolution/phase-zero-gates.mjs phase-two-final checks` | Build TypeScript, lint, 442 Jest tests, 23 Node regressions, 15 migrations and the separate 189-test source suite passed. Lint had zero errors and 2,252 warnings. Full-tree TypeScript still returned exit 2 with 465 diagnostics, down from 1,284. The aggregate checks command returned exit 1. |
| `node scripts/evolution/phase-zero-policy-run.mjs phase-two-input --phase-two-baseline` and `phase-two-final --phase-two` | Both exited 0. The real routes used loopback PostgreSQL via PGlite, Inngest Dev Server, Chromium and synthetic Clerk identities. Six Phase 0 workflow groups and five Phase 1 authorization groups passed on both runs. The old authored document retained section JSON, an exact authorized text download and a foreign denial. Chromium showed the same legacy preview before and after, and checked reflow at 320, 390, 768 and 1440 px. The final run confirmed private HTTP 410s for both procurement endpoints and the showcase redirect. |
| `node scripts/evolution/phase-zero-standalone.mjs phase-two-final` | Exit 0. Landing, static JS, web manifest and database health responded. Protected page redirect and API denials passed. Bundled OCR recognized the exact synthetic premium. |
| `npm audit --omit=dev --audit-level=high --json --fetch-retries=0` | Registry exit 1. Zero critical, 12 high, 16 moderate and three low. The high findings still block release. |

Raw evidence remains under the isolated `.cache/evolution/phase-two-*-evidence` directories. Hosted traffic to retired endpoints, real media-provider generation, and production and backup checks listed in Phase 1 remain unverified. Keep the inherited full-tree diagnostics visible. They cluster in shared AI test utilities, audit examples and validation, and other retained modules. No changes to stored data or queue event names.

**Resume after authorization.** Start Phase 3 from the checkpoint and current working overlays. Unify capture paths and make dispatch durable. Replay the protected policy flow, Phase 1 controls, legacy document and retirement checks, and both configured test roots. Keep dependency, hosted and whole-tree TypeScript gaps open until verified.

## Implementation Phase 3

**PASSED for isolated capture, recovery and evidence verification. Production release remains BLOCKED.** [Capture architecture, recovery and release notes](PHASE_THREE.md). Started from `d1ae521` with the existing overlays. The document upload refactor keeps the pending 255-character title cap staged. Opaque storage keys and the authenticated download URL carry forward the other pending upload hardening. Unrelated staged and unstaged changes remain separate.

| Command or check | Observed outcome |
| --- | --- |
| `node scripts/evolution/phase-zero-snapshot.mjs phase-three-input` and offline `npm ci` | Candidate created and dependencies installed from the working lock. Changed files and the final replay helper were refreshed and hashed. |
| `node scripts/evolution/phase-zero-gates.mjs phase-three-input prepare` | The sandboxed Prisma engine download failed. The authorized retry generated Prisma 6.19.3 and Next route types. |
| `node scripts/evolution/phase-zero-gates.mjs phase-three-input build` and `phase-zero-standalone.mjs phase-three-input` | Final build and standalone smoke passed. Build emitted 157 static pages. The regular signed-out boundaries, asset responses, database health, four traced OCR WASM assets and exact offline OCR text were verified. |
| `node scripts/evolution/phase-zero-gates.mjs phase-three-input checks` | Build-scope types passed. Lint returned zero errors and 2,248 warnings. The configured Jest run passed all 442 tests, the separate source suite passed 189, the Node suite passed 23 and all 16 migrations replayed. Whole-tree TypeScript retained 465 diagnostics and exit 2, so the aggregate checks command returned 1. |
| `node scripts/evolution/phase-zero-policy-run.mjs phase-three-input --phase-three` | The initial replay reached Vault capture but exposed a missing expiry field in the fallback extractor. After wiring the existing exact-date reader into extraction and updating the outdated authorization assertion in Jest, the final replay exited 0. It passed prior user workflows and the new capture, OCR, recovery, generation and erasure checks. |

Machine evidence is under `.cache/evolution/phase-three-input-evidence`. Real Supabase original storage and cleanup, signed hosted delivery, provider behavior when a call is interrupted before commit, and the inherited release gates remain open. No migration ran against the configured user database.

**Resume after authorization.** Start Phase 4 from the reviewed checkpoint and working overlays. Reproduce A03, then use the verified capture generation and spans as the grounding baseline. Preserve the protected Phase 0–3 fixtures. Carry forward the 12 high dependency findings from Phase 2, 465 full-tree diagnostics, and hosted release gates.

## Implementation Phase 4

**Local retrieval and grounding passed. Full Phase 4 exit remains open for the real-provider synthetic subset and independent blinded evaluation. Production release remains blocked.** Started from Phase 3 checkpoint `b176cdf` with the original staged and unstaged overlays. [Phase 4 design, goals and evaluation](PHASE_FOUR.md).

| Command or check | Observed outcome |
| --- | --- |
| `node --import tsx` with the two A03 fixtures on Phase 3 | Exit 0. Reproduced zero chunks for 39 receipt characters, and one exact span out of two policy chunks for 8,550 characters. |
| `node scripts/evolution/phase-zero-snapshot.mjs phase-four-input` and `npm ci --ignore-scripts --no-audit --no-fund --offline --cache ../../lifekeeper-loop16-npm-cache` | Both exited 0 after the isolated snapshot and cache writes were authorized. The snapshot started with 1,108 tracked files and the locked install added 1,436 packages. Refreshed only the named Phase 4 paths and hashes in the candidate manifest. |
| `node scripts/evolution/phase-zero-gates.mjs phase-four-input prepare` | Exit 0. Prisma 6.19.3 and Next 16.4.6 route types generated. An early build-scope type check identified a union typing error in identifier matching. The final checks passed build-scope types after the fix. |
| `node --import tsx scripts/evolution/phase-four-evaluate.mjs` | Exit 0 in the isolated checkout. Fixed one ESM import in the evaluator before the final run. Short fixture now has 1/1 exact chunk and the repeated fixture has 3/3. Non-whitespace coverage passed. Lexical had 9/9 recall@5 and claim support, 1.00 MRR and 3/3 unsupported abstentions. The live subset reported UNVERIFIED. |
| `node node_modules/jest/bin/jest.js --runInBand --runTestsByPath tests/vault-semantic-evidence.test.ts tests/embedding-contract.test.ts` | Exit 0. All 13 tests passed, including provider outage, timeout and scoped cache invalidation. |
| `node scripts/evolution/phase-zero-gates.mjs phase-four-input checks` | Aggregate exit 1. Build-scope TypeScript passed, lint found zero errors and 2,237 warnings, configured Jest passed 448 tests, separate source Jest passed 190, Node regressions passed 23 and all 16 migrations replayed. Full-tree TypeScript exited 2 with the same 465 diagnostics as Phase 3 after normalizing paths and line numbers. |
| `node scripts/evolution/phase-zero-gates.mjs phase-four-input build` | Exit 0. Built 157 static pages and emitted the standalone server in 129 seconds. |
| `node scripts/evolution/phase-zero-policy-run.mjs phase-four-input --phase-four` | Exit 0. Synthetic Clerk identities, isolated PostgreSQL 18.3 via PGlite, local Inngest, private disk adapter, offline OCR and Chromium replayed Phase 0–3 workflows. Phase 4 used the authenticated chat endpoint with captured policy evidence, scope restrictions, stale evidence, and read-after-delete scenarios. Warm p95 was 57 ms in eight requests. |
| `node scripts/evolution/phase-zero-standalone.mjs phase-four-input` | Exit 0 on the final run. Landing, browser assets, database health, signed-out redirects and API denials passed. An anonymous document chat POST returned 401. The traced OCR worker and four WASM files read the exact synthetic amount. |
| `npm audit --omit=dev --audit-level=high --json --fetch-retries=0` | Exit 1. Zero critical, 12 high, 16 moderate and three low advisories. |

Raw evidence lives under `.cache/evolution/phase-four-input-evidence`. `retrieval.json` includes per-class results and denominators for all three rankings. `policy.json` includes the protected workflow, browser and retrieval replay. The hosted and dependency gates from earlier phases remain open. The candidate never accessed the configured user database.

**Stop at the Phase 4 checkpoint.** Recheck the open retrieval evidence and await authorization before starting the Phase 5 renewal pilot.

## Implementation Phase 5

**Pilot prototype verified locally. Participant study pending.** Started from `e464189` and verified that the Phase 4 checkpoint and original Git overlays were intact. Re-read the Phase 5 interaction brief added to the working plan before checkpointing. The [study kit](PHASE_FIVE.md) contains two matched synthetic packets, a conflicting-endorsement case, a loopback review prototype, a counterbalanced eight-person protocol, and a scorer. The prototype links the highlighted, labelled passages and previews the reminder change after selection. Desktop uses paired panes and mobile uses sequential passages. Its calendar is isolated and in memory. The Loop 12 comparison and reminder flow remains the application baseline.

| Command or check | Observed outcome |
| --- | --- |
| `node scripts/evolution/phase-zero-snapshot.mjs phase-five-input` and `npm ci --ignore-scripts --no-audit --no-fund --offline --cache ../../lifekeeper-loop16-npm-cache` | Both exited 0. Snapshotted 1,114 tracked files with the original overlays and installed 1,436 locked packages in the isolated checkout. Copied the named Phase 5 files into the snapshot and recorded their hashes. |
| `node scripts/evolution/phase-zero-gates.mjs phase-five-input prepare` | Exit 0. Prisma and Next route type generation passed. |
| `node scripts/evolution/renewal-pilot/smoke.mjs ../phase-five-input-evidence/pilot`, from the snapshot with `PHASE0_CHROMIUM` | Final exit 0. Exact PDF quotes resolved in all three packets. Chromium selected the labelled highlight, displayed paired desktop panes, switched mobile passages with the change still visible, and requested the cited PDF. The preview left the reminder unchanged. Approval survived reload, a stale tab returned a conflict, and deferring conflicting endorsements preserved the original dates. The smoke also checked correction, undo, rejection and synthetic scoring branches. Screenshots passed at 320, 390, 768 and 1440 px. Intermediate runs exposed an inactive capture tab and a brittle PDF tab URL assertion. The final run focuses the active tab and verifies the PDF request and exact page text. |
| `node node_modules/eslint/bin/eslint.js scripts/evolution/renewal-pilot --format json --output-file ../phase-five-input-evidence/pilot-eslint.json` | Exit 0. Five prototype scripts, zero errors and warnings. |
| `node scripts/evolution/renewal-pilot/score.mjs` without observations | Exit 2, UNVERIFIED. Zero of 16 observed tasks. The generated scorer dry run is technical evidence. Participant timings, unassisted completions and false updates have no observations. |
| `node scripts/evolution/phase-zero-gates.mjs phase-five-input checks` | Aggregate exit 1. Build-scope TypeScript and lint passed, with 2,237 lint warnings and zero errors. Both Jest runs passed at 448 and 190 tests, 23 Node regressions passed, and all 16 migrations replayed. Whole-tree TypeScript exited 2 with the same 465 diagnostics as Phase 4. |
| `node scripts/evolution/phase-zero-policy-run.mjs phase-five-input --phase-four` | Exit 0. Local PGlite, Inngest, private disk storage, fixture identities and Chromium replayed the protected Phase 0–4 flows, including export and revocation, capture recovery and scoped retrieval. |
| `node scripts/evolution/phase-zero-gates.mjs phase-five-input build` and `node scripts/evolution/phase-zero-standalone.mjs phase-five-input` | Both exited 0. Production build emitted 157 static pages. The standalone probes passed for public assets, database health, signed-out boundaries and bundled OCR. |
| `npm audit --omit=dev --audit-level=high --json --fetch-retries=0` | Exit 1. Zero critical, 12 high, 16 moderate and three low advisories. |

Evidence is under `.cache/evolution/phase-five-input-evidence`. Phase 5’s demand gate requires eight opt-in participants and 16 timed tasks. The 40-pair product holdout, application reminder and LifeGraph integration, and production worker replay remain pending. The Phase 4 real-provider and independent blinded evidence also remain open. The prototype never connected to the configured user database.

A follow-up prototype evaluation ran `node scripts/evolution/renewal-pilot/evaluate-rule.mjs` on the same 48 labelled synthetic cases before and after the fixes. The baseline exited 1 with 16/30 exact suggestions and 16/24 eligible cases matched exactly. The corrected run exited 0 with 24/24 on both measures and 24/24 unsupported cases abstained. The fixes verify calendar dates and replacement authority in the fixture format and keep paragraph breaks from altering page numbers. The three-packet Chromium harness passed again at four widths. Raw reports and screenshots are in `.cache/evolution/renewal-rule-recheck-20261209-132615`. This scope covers the local prototype rule. The latest participant observation sheet still contains zero completed timed tasks.

## Phase 6 prerequisite — Evidence-pack byte integrity

Phase 6 integration is **BLOCKED** on the Phase 5 renewal decision workflow and its acceptance evidence. Rechecked `30d1c49`, the updated master plan and the pilot scorer. `node scripts/evolution/renewal-pilot/score.mjs` exited 2 with zero of 16 observed tasks. The independent A14 pack integrity prerequisite was scoped to the existing evidence selection and export route. The participant study and the product’s 40-pair holdout remain open.

Saving an original now hashes the verified scoped object. For captured documents, the saved bytes must agree with the capture hash. The exporter checks the exact bytes against the selection digest and checks the pack and document revisions before returning the ZIP. A legacy selection without a hash prompts review and reselection. A legacy document without a capture can establish a digest from its verified original. Text-copy redactions keep their existing hash and range contract.

Apply `20261209100000_evidence_original_hashes` before deploying the code that writes original hashes. It expands the existing selection constraint and preserves the existing rows, original-file empty-range rule and text-copy hash rule. Application rollback can leave the expanded check in place. A schema rollback to the old check would require handling original hashes written since rollout. Verify rollback against a restorable staging copy before a release. All migrations in this run targeted disposable databases.

| Command or check | Observed outcome |
| --- | --- |
| `node scripts/evolution/phase-zero-snapshot.mjs phase-six-integrity` and offline `npm ci --ignore-scripts --no-audit --no-fund --offline --cache ../../lifekeeper-loop16-npm-cache` | Both exited 0. Snapshotted 1,121 tracked files and installed the locked dependencies without copied environment files. |
| `node scripts/evolution/phase-zero-gates.mjs phase-six-integrity prepare` | Exit 0. Generated the Prisma client and Next route types. |
| `node scripts/evolution/phase-zero-policy-run.mjs phase-six-integrity --evidence-integrity` on the baseline | Exit 1. Replaced the 973-byte original with a valid PDF of the same length. The export unexpectedly returned 200. The first implementation replay also exited 1 when the old database constraint refused an original digest. |
| The same policy runner after the forward migration | Exit 0. Protected Phase 0–4 workflows passed. The equal-size replacement returned 409 and could not be reselected against its capture. The unaffected text copy exported with no original or redaction canary. Original bytes matched the fixture after reselection. A legacy file without a capture could be reviewed and exported. Chromium verified the legacy selection prompt and keyboard access at 320, 390, 768 and 1440 px. |
| `node scripts/evolution/phase-zero-gates.mjs phase-six-integrity checks` and final focused reruns | Build-scope types passed. Configured Jest passed 450, source Jest passed 190 and Node regressions passed 23. The export suites passed 5 tests including two concurrent revision probes. An initial lint error flagged a mock callback as a hook. The final `npm run lint -- --format json --output-file ../phase-six-integrity-evidence/eslint-final.json` exited 0 with 2,237 warnings. Full-tree TypeScript retained the same 465 diagnostics and exit 2. |
| `npm run test:migrations` | Exit 0. Replayed all 17 migrations. Reapplying the expansion over a selection under the previous constraint preserved that row. Invalid original digests and nonempty original ranges were rejected. |
| `node scripts/evolution/phase-zero-gates.mjs phase-six-integrity build` and `node scripts/evolution/phase-zero-standalone.mjs phase-six-integrity` | Final exits 0. An initial concurrent build encountered a Windows Prisma engine lock. The retry passed and emitted 157 static pages. The standalone smoke verified assets, database health, signed-out route guards including the pack endpoint, and persisted OCR assets. |
| `npm audit --omit=dev --audit-level=high --json --fetch-retries=0` | Exit 1 with zero critical, 12 high, 16 moderate and three low advisories. |

Machine evidence is under `.cache/evolution/phase-six-integrity-evidence`. The evidence-pack prerequisite passed locally. Incident applicability, renewal-driven pack revalidation, the 20-case Phase 6 acceptance set, interface consolidation and hosted verification remain open.

## Implementation Phase 6

The user stopped the Phase 5 study at checkpoint `1085ff3` and authorized Phase 6. The latest working plan defers Phase 5 and authorizes using saved comparisons, explicit source review and existing reminder actions. The pilot has zero of 16 observed human tasks. The product's 40-pair renewal holdout and the comparative usability result remain **UNVERIFIED**. See [Phase 6 scope and artwork](PHASE_SIX.md).

The disposable candidate includes the original staged and unstaged overlays. It uses synthetic identities, PostgreSQL 18.3 via PGlite, local Inngest, private disk storage, local fonts and offline OCR language data. The policy run uses chromium if `PHASE0_CHROMIUM` is set. It also uses `PHASE0_PGLITE_SOCKET`, `PHASE0_INNGEST`, `PHASE0_FONT_FIXTURE`, `PHASE0_OCR_LANGUAGE` and the fixed fixture day `PHASE0_FIXTURE_DATE=2026-12-09`.

| Command or check | Observed outcome |
| --- | --- |
| `node scripts/evolution/phase-zero-snapshot.mjs phase-six-input` and `npm ci --ignore-scripts --no-audit --no-fund --offline --cache ../../lifekeeper-loop16-npm-cache` | Both exited 0. Snapshotted the working candidate and installed 1,436 locked packages. Synced the scoped files and recorded SHA-256 digests in the candidate manifest. |
| `node scripts/evolution/phase-zero-gates.mjs phase-six-input prepare` | Exit 0. Prisma 6.19.3 and Next.js 16.4.6 types generated. An initial focused type check caught widening of the new selection mode, which was corrected. |
| `node scripts/evolution/phase-zero-gates.mjs phase-six-input checks` | Aggregate exit 1. Whole-tree TypeScript retained 465 diagnostics and exit 2. Build-scope TypeScript, lint, 450 Jest tests, 190 source Jest tests, 23 Node regressions and 18 migration replays passed. Lint had zero errors and 2,237 warnings. Final changed-file ESLint had zero errors and 11 warnings. The export tests exercised pack and document revision changes during storage retrieval. |
| `node scripts/evolution/phase-zero-gates.mjs phase-six-input build` | Exit 0. Webpack compiled, build-scope TypeScript passed again, 157 static pages were generated and the standalone server was emitted. Total local build time was 107.9 s. |
| `node scripts/evolution/phase-zero-standalone.mjs phase-six-input` | Exit 0. The emitted server served landing HTML, JavaScript and both WebPs byte-for-byte. Database health passed. Signed-out workspace routes redirected and protected API calls returned 401. The packaged OCR worker and four WASM assets recognized the synthetic receipt amount. |
| `node scripts/evolution/phase-zero-policy-run.mjs phase-six-input --phase-six` | Final exit 0. Replayed the inherited policy workflow and prior byte-integrity checks plus the 20 Phase 6 HTTP cases. The first run passed the 20 HTTP cases and failed the browser Back assertion. Switched tabs to manual keyboard activation and avoided duplicate history entries. A later replay waited for Records client data before opening disclosures after an earlier development hydration warning. |

The HTTP cases covered both terms' start and expiry boundaries, overlapping terms, an incident before renewal, clearing the date, archived or deleted evidence, corrected text, a pending capture, same-length replacement and a missing original. Every case retained the receipt approval. The redacted archive had two expected entries, no private canary in the filenames or contents, and a masked receipt. The downloaded restored PDF matched the exact fixture digest. Signed-out or cross-workspace reads and writes were checked by the protected policy replay, including explicit sharing revocation.

The manual pack review with no saved incident showed both selected terms as eligible. Saving the earlier incident kept the earlier policy approved and flagged the renewal. Chromium verified the empty vault and keyboard file picker, source links from the Records timeline, review filter restoration through Back, and source-specific pack review and focus return after closing it. It checked the stale flag after reload, text and capture access with images blocked on first use, reduced motion, 200% emulated page scale and reflow at 640 CSS pixels. Screenshots at 320, 390, 768 and 1440 CSS pixels cover first use, empty Documents, populated Needs attention, comparison and pack review.

**Open gates.** Human comparative usability, hosted services, real-device accessibility, screen-reader output and a complete keyboard-only browser replay of every server mutation remain **UNVERIFIED**. The evidence-pack extension has no measured comparative usability result. The inherited dependency audit and whole-tree type issues remain open. Production release remains blocked.

Test reports and screenshots are in `.cache/evolution/phase-six-input-evidence`. Stop at the Phase 6 checkpoint and await authorization for Phase 7.

## Implementation Phase 7

**Local audit checkpoint complete. Production release remains BLOCKED.** The user authorized Phase 7 from `e00eb3e`. [Audit, performance and release evidence](PHASE_SEVEN.md). Captured the working overlays in `phase-seven-input` and the scoped candidate in `phase-seven-final`. The standalone candidate passed, including both HTTP 410 responses for the retired vendor upload route. The live advisory count fell from 12 to 9 high findings. The synthetic evidence-pack backup restored and the Phase 6 review migration reapplied with both selections and the original digest preserved.

The candidate replay passed 20 evidence-review cases, two-tenant boundaries, account revocation, a synthetic Stripe signature and repeat delivery, and the retained browser workflow. Both Jest replays, 23 Node regressions, 18 migrations, build-scope types and lint passed. Whole-tree TypeScript retains 465 diagnostics. The paired production fixtures recorded zero failed HTTP capacity samples. The corrected visual replay measured first-use and empty-state artwork and verified that populated Documents fetched neither editorial asset.

**Resume release verification.** Start from the recorded candidate and use an authorized staging target for hosted identity, storage, jobs, billing, provider evidence, privacy and restore. Resolve the advisory and type gates and record the open accessibility, human usability and folder-restore evidence. Phase 5 remains deferred. The local release candidate is a workspace checkpoint. Existing staged user work was preserved.

## Release completion checkpoint

**Local code gates passed. Production release remains BLOCKED.** [Release completion evidence](RELEASE_COMPLETION.md). From the Phase 7 workspace, resolved all 465 inherited whole-tree TypeScript diagnostics and reduced the public npm production audit from nine high findings to zero. The final candidate passed 452 Jest tests, the separate 190-test source replay, 23 regressions, 18 migrations, standalone build and workbook and OCR smoke, synthetic restore, and the browser and worker replay with 20 evidence-review cases. Remaining hosted and independent usability checks require an authorized staging environment and the applicable participants and devices. The active workspace development server retains its prior install. Phase 5 remains deferred.
