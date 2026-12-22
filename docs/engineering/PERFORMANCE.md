# Performance baseline

## Phase 12 • Paired replay

At 2,000 rows the offline scale run measured baseline to indexed median SQL of 35.33 to 2.12 ms for deductible and 30.79 to 14.94 ms for premium plus ID. Native PostgreSQL under concurrent verification measured 459.27 ms for index creation with ShareLock and 615.14 ms for the 1,000-row query including ten long extractions. These single samples were slower than the previous 307.8 and 426.3 ms. No causal improvement or hosted SLO is claimed. See [learned ranking](RETRIEVAL_EVAL.md).


Measured on 2026-11-28 in the local Windows workspace. Measurements are lab samples. Browser captures use Next dev with a signed-out session. Production bundle measurements use the completed Webpack build. They represent different conditions and must be compared separately.

## Browser load

Chrome ran headless with HTTP cache disabled and no CPU or network throttling. Each row represents one capture. Navigation and paint values are milliseconds. The first desktop landing navigation included Next development work after other probes. It is an outlier and is not a production baseline. CLS is the sum of shifts without recent input before capture.

| Capture | Viewport | TTFB | DOM ready | Load | LCP observed | CLS |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| [Landing desktop](baseline/landing-desktop.png) | 1440 × 900 | 16,341 | 16,463 | 16,695 | 16,528 | 0 |
| [Landing mobile](baseline/landing-mobile.png) | 390 × 844 | 68 | 91 | 390 | 112 | 0 |
| [Sign-in desktop](baseline/sign-in-desktop.png) | 1440 × 900 | 76 | 99 | 309 | 108 | 0 |
| [Component showcase](baseline/showcase-desktop.png) | 1440 × 900 | 874 | 916 | 1,188 | 996 | 0 |

## HTTP response and redirect latency

Five sequential loopback `curl.exe` GETs per route, no redirect follow. Values are median and range of total call time in milliseconds. These timings exclude browser JS and assets and measure signed-out redirects in place of authenticated navigation.

| Request | Status | Median | Range |
| --- | ---: | ---: | ---: |
| `/` | 200 | 99.3 | 91.0–109.6 |
| `/sign-in` | 200 | 70.9 | 60.3–105.8 |
| `/dashboard` | 307 | 16.5 | 13.4–17.4 |
| `/assistant` | 307 | 47.3 | 27.5–452.8 |
| `/overview` | 307 | 34.0 | 29.8–146.5 |
| `/api/v1/documents` | 401 | 33.5 | 26.5–57.0 |
| `/api/v1/pricing/plans` | 200 | 45.9 | 29.7–83.8 |
| `/api/v1/health` | 503 | 36.1 | 23.0–53.5 |

## Production JavaScript

Node enumerated 253 JS files under `.next/static/chunks` recursively. Total output was 3,302,882 raw bytes and 1,008,547 bytes compressed individually with Node's default gzip. For prerendered routes the counts below deduplicate local JS `src` references in `.next/server/app/*.html`. Totals exclude CSS, fonts, Clerk network resources, and subsequent lazy chunks.

| Page | JS files | Raw bytes | Gzip bytes |
| --- | ---: | ---: | ---: |
| Dashboard | 19 | 899,599 | 279,643 |
| Records | 25 | 1,084,625 | 320,481 |
| Reminders | 20 | 958,900 | 291,673 |
| Chat | 19 | 892,201 | 277,801 |
| Settings | 19 | 896,440 | 278,601 |

## Database and document processing

| Probe | Result |
| --- | --- |
| Configured PostgreSQL, Prisma `SELECT 1` | Approved read-only run measured 7,278.7 ms for the first call and 2,859.6 / 2,968.2 / 3,040.1 / 2,874.8 / 3,089.0 ms for five warm calls. Median warm round trip 2,968.2 ms. Includes client, pooling, and transport. Server execution time and live schema state are UNVERIFIED. |
| Local PDF parsing | One-page 1,677-byte synthetic purchase invoice with object streams disabled. First extract 111.01 ms. Five warm parses 4.80–11.79 ms, median 6.50 ms. Text assertion passed. |
| Local structured extraction | Same parsed invoice, model keys and Docling disabled. Extraction returned `SUCCESS` via `heuristic-engine`. First extract 5.25 ms, five warm runs 0.33–1.60 ms, median 0.47 ms. |
| Alternate PDF layout | Equivalent 1,141-byte invoice with object streams enabled loaded in `pdf-lib`. Server parsing returned `pdf-parse-failed` and no text. No success latency recorded. |

UNVERIFIED measurements include production browser navigation, authenticated API percentiles, INP, real-user field metrics, representative database query plans, hosted AI and embedding latency, image OCR, and end-to-end upload-to-review timing. The records route's initial JS and the remote database round trip warrant further profiling under controlled conditions.

## Loop 1 parser smoke measurements

The local parser extracted text from both one-page fixtures using `pdf-parse` with Docling disabled. With object streams off, 1,308 bytes parsed in 105.88 ms on first import with a 4.51 ms median across five warm calls. With object streams on, 887 bytes parsed in 5.32 ms on the first call for that already-loaded parser with a 4.32 ms warm median. These fixtures differ from the original baseline. The verified change is support for both layouts.

## Loop 2 design system

The showcase browser check covered functional and responsive behavior at three viewport widths. This loop did not collect comparable load, navigation, or API measurements. The existing baseline remains the reference for later profiling.

## Loop 3 workspace redesign

Chromium sampled viewport overflow at 1440, 768 and 390 px along the synthetic browser workflow. This loop measured rendering and interaction correctness. Comparable load timings, browser INP and production resource measurements remain UNVERIFIED. Search cancels superseded requests and document text loads on demand. The previous lab baseline remains the reference for Loop 13.

## Loop 4 architecture refactoring

Removed six unused source and backup paths and four unused direct dependencies. The app entry-point scan retained 201 roots and 103 reachable component modules. The production build completed for the same 142 static pages as Loop 3. These are counts of scope and build output. Bundle size and end-user latency improvements were not measured.

## Loop 5 capture processing

Inbox upload returns after storing the original and handing off to Inngest. Extraction happens in the worker, and the relevant view polls every three seconds while work is pending. Local verification checked the handoff and status changes. Comparable latency, production resources and provider performance remain UNVERIFIED.

## Loop 6 relationship lookup

Graph reads use the two endpoint indexes and page at 30 connections. The picker returns up to 20 records per type and search. Exact-identifier suggestions check up to 150 recent extracted documents from the current workspace and return up to eight matches. The contextual page fetches its graph when opened. Production query plans and latency remain UNVERIFIED.

## Loop 7 comparison cost

Comparison runs on demand. Direct PDF extraction is capped at 15 MiB, 60 pages and 240,000 characters per source. The response includes up to 80 differences with a total count. The picker returns up to 40 documents and 20 recent saved pairs. One warm browser comparison of two synthetic two-page PDFs logged 81 ms in the isolated dev runtime. Large-file latency and production query plans remain **UNVERIFIED**.

## Loop 8 insight scans

Each scan checks up to 400 rows per source type, 16 document links per subscription, and 32,000 characters per relevant document. The workspace paginates results at 24 findings. The daily job batches up to 20 workspaces per durable step and sends no alerts. A warm local read of the ten-finding fixture took 53 ms in the dev runtime. Production scan throughput and query plans remain **UNVERIFIED**.

## Loop 9 action aggregation

Action Center evaluates the existing bounded insight scan and loads up to 120 rows per additional source query. The same snapshot supplies the current page and weekly briefing. Action pages have up to 20 rows. A warm isolated dev read of Resolved took 69 ms. Production throughput and query plans remain **UNVERIFIED**.

## Loop 10 readiness calculation

Each report reads up to 100 active event links and up to 32,000 characters per linked source. The event index returns the first 60 event names in alphabetical order. Date previews run deterministic checks over records and make no model calls. One warm date-preview API request took 48 ms in the isolated developer runtime. Production throughput and query plans remain **UNVERIFIED**.

## Loop 11 evidence assembly

Each pack supports up to 16 selections. The context reads up to 12 direct and 32 adjacent links, then surfaces up to 24 candidate documents. A text-copy preview reads a recorded snapshot capped at 32,000 characters. ZIP input is bounded to 32 MiB of selected data and generated overview. One warm export of a text copy and a short original took 46 ms in the isolated developer runtime. Large-file memory use and hosted storage latency remain **UNVERIFIED**.

## Loop 12 policy lookups

An insurance detail checks up to 100 recent active policies and inspects up to 32,000 recorded characters per candidate. A proposed vehicle requires one exact identifier match within the workspace. Version lookups run on demand and use recorded text. Comparing selected files remains a separate request. Production plans and latency remain **UNVERIFIED**.

## Loop 13 comparable samples

The baseline used the Loop 12 source and completed Webpack build. Both API probes ran on Windows loopback with synthetic Clerk identities, the generated Prisma client, migrated PGlite over PostgreSQL TCP, and 2,000 eligible bills. Each row uses 25 sequential warm GETs after four warmups. These timings include HTTP and serialization.

| Request | Median ms | p95 ms | JSON bytes |
| --- | ---: | ---: | ---: |
| Original full overview | 64.46 | 74.25 | 1,071 |
| Optimized full overview | 43.43 | 64.52 | 1,071 |
| Navigation projection used on secondary routes | 31.55 | 37.42 | 339 |

The full overview aggregate returns one bill summary row in place of 2,000 bill result rows in this fixture. The navigation projection reads storage and upcoming reminders after resolving the active account. It omits overview metrics and recent document payloads. The same storage and reminder values were asserted in both responses.

Chromium measured five warmed 1440 × 900 Records navigations per version with HTTP caching disabled and no throttling. The first navigation warmed the route. These are Next development samples and subject to local load and font fallback. LCP moved from 224 to 124 ms, TTFB from 87.4 to 73.5 ms, and DOMContentLoaded end from 215.4 to 101.7 ms. Both median CLS values were 0.00153. Records requested the navigation data once and the dashboard requested the full overview once. INP and production browser paint remain **UNVERIFIED**.

The paired extraction probe ran 60 alternated warm calls per version in one Node process, with hosted model keys empty. The serialized fields, source evidence and confidence matched after excluding run timing metadata.

| Recorded text | Baseline median / p95 ms | Optimized median / p95 ms |
| --- | ---: | ---: |
| 394,964 characters with invoice first | 4.72 / 6.19 | 3.51 / 4.70 |
| 394,964 characters with invoice last | 9.36 / 11.69 | 8.27 / 10.79 |
| 174-character invoice | 0.062 / 0.082 | 0.059 / 0.087 |

Production JavaScript comes from local Next Webpack builds with the same build configuration. The prerendered route rows count unique script `src` references and gzip each file individually. The dynamic Inbox row uses the union of the shell and Inbox client references in its build manifest. Subsequent module loads are outside these counts.

| Route | Files before → after | Raw bytes before → after | Gzip bytes before → after |
| --- | ---: | ---: | ---: |
| Records | 24 → 26 | 1,085,326 → 1,001,709 | 322,776 → 310,245 |
| Dashboard | 20 → 21 | 906,611 → 908,006 | 283,714 → 284,625 |
| Action Center | 22 → 23 | 961,971 → 963,565 | 298,259 → 298,958 |
| Smart Inbox client references | 11 → 11 | 361,406 → 347,628 | 110,319 → 105,551 |

Real-user latency, deployed PostgreSQL plans, provider token and model latency, and OCR throughput remain **UNVERIFIED**. The development profile still observed duplicate Records summary and asset-list effect requests. Production request duplication on those lists was outside the sample.

## Loop 14 performance recheck

Before upgrading Next.js, the Loop 13 fixture reproduced the 339-byte workspace navigation response and 310,245 gzip bytes of initial Records JavaScript. Warmed medians were 32.53 ms for full overview and 30.47 ms for navigation. Records browser LCP was 140 ms and CLS was 0.00153. Paired extraction yielded identical evidence and medians of 4.80 → 4.20 ms and 8.51 → 7.55 ms for its large fixtures. These are local performance regression checks. Deployed timings and an equivalent post-upgrade performance profile remain **UNVERIFIED**.

## Checkpoint 6 • Phase 7

Global search previously lowercased the full extraction once per word. It now does that once per matching document, stops at an unbeatable offset zero and selects only rendered record fields. No result cache was added. Timed the old and new position loops in Node with performance.now, alternating order for four warmups and 20 measured runs. Each batch contained 20 uppercase synthetic strings with a late hit on term nine of ten. Asserted identical offsets on every run. These are CPU microbenchmarks in ms, excluding database, HTTP and UI work.

| Characters per document | Previous median / p95 | Current median / p95 |
| --- | --- | --- |
| 2,000 | 0.46 / 0.77 | 0.34 / 0.62 |
| 32,000 | 7.95 / 9.04 | 5.80 / 6.38 |
| 500,000 | 194.41 / 210.20 | 105.39 / 115.96 |

Separate PGlite node --import tsx scripts/retrieval/evaluate.mjs --scale run checked edit, archive, deletion and replacement visibility at each scale. At 2,000 documents the baseline and lexical median/p95 were 51.61/58.43 versus 3.14/4.24 ms for collision deductible and 42.44/55.42 versus 20.82/27.33 ms for premium OR-3451. The mixed identifier still scans text. These measure SQL candidate retrieval alone. Concurrent local builds can affect absolute timings.

Action Center and Insights previously scanned for benefits and effective dates even without a linked asset. No overlap finding can exist without that link. Ran detectInsights with 400 unlinked synthetic policies and 400 expiry reminders dated one day after the stated expiry. Three warmups, ten measurements in each revision. At approximately 2,000 characters median CPU time was 17.20 then 14.87 ms. At 32,000 it was 102.09 then 65.44 ms. All four runs produced 401 findings and identical serialized output digest prefix 09233798cf0d. Separate runs, no HTTP or database timing included. Capacity builds below predate this optimization.

### Isolated HTTP capacity

Two fixture production builds using PGlite and synthetic identities, verify-34288 then verify-43344, before and after global search changes. Eight warm requests per route, size and concurrency, 384 total with zero errors. Chromium visual probes passed. Concurrency 1 / 4 / 8 timings in ms. With eight samples p95 is the maximum.

| Documents | Search median before | Search median after | Search p95 before | Search p95 after | Median bytes both |
|---|---|---|---|---|---|
| 12 | 55 / 137 / 292 | 46 / 116 / 184 | 65 / 212 / 472 | 63 / 169 / 260 | 5,059 |
| 720 | 55 / 115 / 237 | 35 / 78 / 137 | 64 / 185 / 358 | 38 / 116 / 224 | 8,395 |

The first measurement overlapped another build. Unchanged routes also moved substantially. Treat HTTP timings as observations only. At 720 documents and concurrency eight the second build measured median/p95 of 673/674 ms for actions, 592/605 for insights and 241/261 for evidence. Prioritize server-side scan costs and repeat with dedicated PostgreSQL under controlled load before setting latency targets.

## Phase 11 • passage selection

The initial single-process samples suggested a head-match speedup and possible tail regression. Compared the original and changed selectPassage functions in a paired Node 24 process, same TypeScript transpilation, five warmup pairs and 25 alternating measured pairs for each case. The synthetic text placed “Sapphire indemnity USD 416.” before or after repeated “Archive line item. ” text. The query was “Sapphire indemnity”. All six cases returned identical complete evidence objects between versions. Only stop once all distinct query forms have offsets. The original full scan is still needed if a variant is absent.

| Approximate characters | Head median before → after, ms | Tail median before → after, ms |
| ---: | ---: | ---: |
| 32,000 | 1.675 → 0.078 | 1.787 → 1.752 |
| 120,000 | 6.330 → 0.090 | 6.090 → 5.830 |
| 500,000 | 20.168 → 0.112 | 20.729 → 20.894 |

Other verification was running. The tail measurements are mixed, with a slight increase at 500,000. These are local token scans only. The separate pre-change PostgreSQL 18.3 run measured 499 ms for search through 1,000 documents including ten long tails and 302 ms for index creation. No end-to-end speedup inferred.
