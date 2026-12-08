# Evolution audit execution state

## Checkpoint 1 — December 8, 2026

Baseline main at 7f3e04e with existing staged route, provisioning and auth changes plus unstaged lockfile, search, settings, assistant, audit, reminder and proxy edits. Audit the working tree. Preserve the index. Checkpoints are files under this directory.

Read the engineering plan, execution state, feature and release records, package scripts, build/test configuration and migration harness. Previous Loop 16 is blocked for hosted readiness. A subsequent configured database repair is historical evidence of drift. The existing locally configured database and upload directory may contain user data.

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
