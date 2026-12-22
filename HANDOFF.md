# Lifekeeper production readiness

## Phase 12 follow-up • Vercel preview updated December 22, 2026

The user requested an update to [the existing staging URL](https://lifekeeper-staging-28657156.vercel.app/sign-in). The no-deployment statements in Checkpoint 9 describe the earlier audit. Production remains NO-GO. No production promotion, Git push, migration, database write or credential change was performed by this release procedure.

- Packaged 908 working-tree runtime files matching verify-45868 byte for byte. Excluded dotenv files, local uploads and the temporary localhost identity override. Used the existing preview settings. Only HANDOFF.md and docs/engineering/EXECUTION_STATE.md changed for this record. The optional ignored .env.clerk.local template was excluded.
- Vercel CLI deploy --environment preview and deploy wait returned READY. The alias API confirmed lifekeeper-staging-28657156.vercel.app moved from dpl_k94fCDVNtM7yoNNZ2udPSeEGRzGa to dpl_54kwUvgpZLGjnznPTrp5t2BjWa9b. If rollback is authorized, verify the current alias first, then use `vercel alias set lifekeeper-staging-8achqoslq-cool-1270.vercel.app lifekeeper-staging-28657156.vercel.app --scope cool-1270` and recheck the alias and health.
- Public requests met Vercel SSO. After the switch, vercel curl through authorized preview access returned 200 on /sign-in with Clerk development configuration, 307 to Clerk handshake on /dashboard with document headers, 200 healthy with request ID on /api/v1/health and 401 on /api/v1/reminders. A non-document dashboard probe returned 404 on both the previous deployment and candidate. The first old health request reached SSO. A secondary build-log filter failed on Windows. Deployment status and checks above were obtained separately.
- Next verify interactive sign-in with a staging account. Signed-in workflows remain unverified. Preview can reach live Supabase. Keep write tests isolated, leave the lexical index migration pending a separate rollout, and retain the other release blockers in FINAL_AUDIT.md.

## Checkpoint 9 • Phase 12 independent final audit

**Phase 12 local audit finished. Production NO-GO.** This is the active checkpoint. All earlier pause and resume directions are historical. No new phase or restart is required. The working copy remains on main at ca41deb, nothing staged. No commit, push, deployment, destructive database operation, live integration or paid request. Preserve all tracked and untracked work. The complete original requirements and isolated replay instructions are below in HANDOFF.md.

Both TypeScript scopes, 715 Jest tests across 96 suites, 40 Node regressions, 19 migrations, build (157 pages), standalone smoke (12 HTTP probes and three widths), both isolated database journeys, four learned evaluation splits and the full verify-45868 browser and restore/reapply passed. Lint passed with 1,931 warnings. The first complete Jest run failed two assertions because an account fixture lacked the Clerk ID required by the new identity check. Added the fixture ID and reran without changing assertions. Initial smoke and registry access were denied by the sandbox. Approved repeats succeeded. npm audit high threshold passed with zero high or critical, 18 moderate and 3 low.

Final changes after 9A include strict profile fields, isolated Clerk profile caching, preservation of the original instant during reminder edits, generation-specific best-effort cleanup of unpublished vectors and a corrected workspace summary fixture. Never delete an entire document's vectors to compensate for a losing generation. Ambiguous commits require reconciliation. The suite copy matched all 1,064 checked files. Build input differed only in the later fixture correction. See docs/engineering/FINAL_AUDIT.md, VERIFICATION.md and ISSUES.md for decisions, failures and scope.

**Next work** requires separately authorized isolated staging for identity and revocation, storage and vector purge, provider faithfulness and costs, delivery, remote CI, load, index rollout, alerting and disaster recovery. Revisit advisory and lint debt, explicit midnight ambiguity and monetary migration planning. Do not point tests at localhost or preview credentials. No hosted release authorization.

**Manifest supplement** to the 174 paths below. Checkpoint 8 added src/app/api/v1/documents/[id]/process/basic/route.ts and tests/basic-processing.test.ts. All 176 remain. Additional paths since intake are docs/engineering/DECISIONS.md, src/app/api/v1/records/important-dates/[id]/route.ts, src/app/api/v1/user/{route.ts,init/route.ts,sync/route.ts}, src/app/api/v1/webhooks/clerk/route.ts, src/lib/ai/services/{content-integrator,document-embedding-processor,document-sections-analyzer}.ts, src/lib/{auth,validations}.ts, src/lib/inngest/functions/process-document-basic.ts and tests/{auth-flow,embedding-contract,account-session,processor-privacy}.test.ts. Total 192 paths.


## Checkpoint 9A • Phase 12 independent audit underway

Phase 12 authorized. This supersedes prior stop instructions. HEAD ca41deb. git status --porcelain -uall matched the 174 listed files plus the two Checkpoint 8 files exactly, 139 tracked edits, 37 new, nothing staged. 1,062 selected web paths matched the no-dotenv suite copy. Build snapshot differed in phase-zero-policy-run.mjs. Production blocked.

Authentication regression tests initially failed three cases. Guarding deleted users and workspaces, identity mismatches, provider cache separation, conditional profile changes and redacted logs in auth.ts, user routes and Clerk webhook. Processor logging and worker scope changed in document-processor, document-sections-analyzer, content-integrator and process-document-basic. 31 focused tests passed. Timed alerts, rescheduling and protected reminder metadata initially failed nine new assertions. Important date edits also reset channels. Fixed scheduler, reminder and record services and schemas and important-date route. 94 focused tests passed. Aligning assistant, global search and UI labels. rankCandidates now filters unambiguous inactive policies for current questions. 11 retrieval regressions and 96 learned labels passed execution. See final audit for limits. Next verify combined suite, browser and database replay on final sources. All hosted work remains UNVERIFIED.

## Checkpoint 8 • Phase 11 local verification complete • December 22, 2026

**Stopped at the user's requested boundary. Phase 11 local verification is complete. Phase 12 has not started. Production remains blocked.** This entry supersedes all earlier continuation instructions. No deployment, push, live database change, paid API or commit. HEAD ca41deb. All 174 paths in the Checkpoint 6 manifest remain, plus src/app/api/v1/documents/[id]/process/basic/route.ts and tests/basic-processing.test.ts. Nothing staged. Preserve all 176 paths.

The original objectives and constraints remain in HANDOFF.md and docs/engineering/MASTER_PLAN.md. See docs/engineering/VERIFICATION.md, Checkpoint 8, for commands, failure history, measurements and the numbered matrix of all 15 journeys. Each has synthetic evidence. Hosted sign-up, live AI generation and faithfulness, external vector indexing and purge, storage, actual notification receipt, CI, rollout and production recovery are UNVERIFIED. The independent audit and release decision remain pending.

Changes since Checkpoint 6 include src/app/onboarding/page.tsx and tests/onboarding-journey.test.tsx for same-file retry, confirmed IDs, timeout and navigation safety. The basic processing route now validates access and limits final writes to its claimed run. src/lib/ai/assistant/retrieval.ts and tests/regression/assistant-retrieval.test.ts reduce unnecessary scanning while preserving exact versus synonym selection. See docs/engineering/PERFORMANCE.md. scripts/evolution/phase-zero-browser.mjs and scripts/evolution/phase-zero-policy-run.mjs cover Chromium startup, onboarding, batch persistence, archive restoration, subscription changes and separated spending. No schema or dependency changes in this batch.

Final application checks passed 684 Jest tests across 94 suites, 39 Node regressions, 19 migrations, both TypeScript scopes, build with 157 static pages and standalone smoke with 12 HTTP probes plus three viewport widths. Lint passed with 1,938 warnings. Full verify-25172 including OCR, Chromium and restore/reapply passed. Extra HTTP checks were added afterward and passed on fresh verify-9116 with --intake-only, three completed uploads, restoration, cross-workspace denial, INR/USD spending and pause, plus restore/reapply. Lint was rerun after this script change. Both database journeys and the four learned evaluation splits totaling 96 questions passed execution. git diff --check passed. 1,063 web, configuration and test paths matched the isolated suite copy.

**Next action is to wait.** Only if the user authorizes Phase 12, recheck staged and unstaged status against the preserved manifest, read AGENTS.md, the engineering records and relevant installed Next guides, then independently compare the combined implementation and evidence against the master plan. Revisit remaining provider, warning, advisory and raw logging risks, reconcile README and deployment documentation and record a supported release decision. Keep local and preview environment files away from synthetic tests.

## Checkpoint 7D • Phase 11 browser and build evidence

Phase 11 only. Full isolated verify-25172 passed including local OCR, citations, approval after a 503, three reminders, same-PDF onboarding retry after a simulated 503, dashboard navigation, two-file Vault upload and three completed extractions. Forward, restore and reapply passed. Refreshed lk6build-38872 build exited 0 with 157 pages. Its standalone replay passed 12 HTTP probes and Chromium 375/768/1440 plus the security anchor. Lint exited 0 with 1,938 warnings. Both final database journeys exited 0. All 1,063 checked paths matched the test copy. Incoming 174 paths all present, index unchanged.

Added HTTP archive/restore and create/read/pause/summary assertions to scripts/evolution/phase-zero-policy-run.mjs after that replay. Run --intake-only on a fresh disposable fixture and recheck lint. Then record the journey matrix and stop before Phase 12. Hosted identity, providers, delivery, storage, rollout and restore remain unverified.

## Checkpoint 7C • Phase 11 final gates running

Stop at Phase 11. No independent Phase 12 audit or release authorization. All 174 incoming paths retained, with two additional paths, src/app/api/v1/documents/[id]/process/basic/route.ts and tests/basic-processing.test.ts. The legacy route could write FAILED without a claim or after replacement. It now checks workspace write rights, bounds JSON, claims a fresh run transactionally and gates final writes by run. Regression checks include late failures and serialization after commit. Internal processor logs and hosted execution remain open.

The first browser run verify-45360 stopped at Chromium startup during approval. scripts/evolution/phase-zero-browser.mjs now waits for the page target after port publication. Fresh verify-25172 in progress. Isolated npm test passed 684/684 in 94 suites, test:regression 39/39, test:migrations 19 and both type-check scopes exited 0. Learned evaluation used 42 development, 18 holdout, 16 challenge and 20 blind labels after correcting a shell argument error. See docs/engineering/PERFORMANCE.md for the paired retrieval timing. Build in lk6build-38872 has been refreshed from 1,063 source/config/test paths. Check build, standalone smoke, lint, policy including intake and restore, then map all journeys and stop. Production remains blocked.

## Checkpoint 7B • Phase 11 verification

**Stop after Phase 11. Phase 12 is not authorized in this session.** This supersedes the earlier continuation instruction. Production remains blocked.

Extended scripts/evolution/phase-zero-browser.mjs and phase-zero-policy-run.mjs with Chromium onboarding and multi-file persistence checks. Full policy replay verify-45360 in progress. Both scripts/retrieval/assistant-journey.mjs and postgres-journey.mjs passed on disposable databases. Native PostgreSQL confirmed one notification from six workers, three reminders from five approvals and stale-edit protection. Root lint exited 0 with 1,944 warnings before the latest retrieval edit.

Optimized src/lib/ai/assistant/retrieval.ts to stop after finding every requested variant's first occurrence. Tests/regression/assistant-retrieval.test.ts passed 10/10 including exact-vs-synonym page selection. The policy replay snapshot predates this optimization. Recheck final suites, build, smoke, browser evidence and remaining worker recovery fixes, then record the 15 journeys and stop.

## Checkpoint 7 • Phase 11 in progress

This supersedes the Checkpoint 6 pause. The user authorized finishing Phases 11 and 12 autonomously. All 174 incoming paths retained at ca41deb. Prior build sessions were unavailable. Both logs reached the route list. Fresh build in the no-dotenv lk5-parse5-isolated copy exited 0 with 157 static pages. Initial smoke failed with loopback EACCES. Authorized rerun passed 12 HTTP checks and Chromium widths 375/768/1440. The incoming source passed npm test (667/93), test:regression (38), test:migrations (19), type-check and type-check:all. The extra services/docling-api/start.mjs outside the web fixture was absent from it.

After that run, src/app/onboarding/page.tsx now requires a returned document ID before reporting a saved file, bounds the request and disables navigation while uploading. tests/onboarding-journey.test.tsx passed 2/2 including same-file retry after 503 and malformed success. Next verify real local browser uploads, remaining journeys and final gates. No live access. Release blocked.

## Checkpoint 6

### Phase 11 • HANDOFF • December 22, 2026

**Phase 11 unfinished. Phase 12 NOT STARTED. Production blocked.** The user paused here for another agent to finish Phase 11 and then Phase 12. This entry supersedes all older resume instructions. Checkpoint 5 and earlier Phase 11 notes are history. Follow AGENTS.md and docs/engineering/MASTER_PLAN.md in numerical order. Phase 0 baseline and Phase 1 local checks were carried forward, Phases 2–10 have local results below. External gaps remain open. See HANDOFF.md for the complete requirements, decisions, working-tree manifest and commands.

At transfer HEAD ca41deb, 138 tracked changes plus 36 untracked files, 174 paths total, nothing staged. No commit, push, deployment or live database work. Preserve the entire tree including untracked files. Do not reset, clean, stash, overwrite user edits or regenerate from HEAD alone. Public model downloads, isolated test dependencies and engineering documentation edits were authorized. Never use live Supabase, real credentials, production writes, destructive database operations or paid APIs. Local and preview configuration may be live. No GitHub run was verified.

**Most recent evidence** • Isolated full suite BEFORE the last onboarding edit passed 666 tests across 92 suites, 38 Node regressions, 19 migrations and both TypeScript scopes. Root lint exited 0 with 1,944 warnings. All four learned splits ran again across 96 labels. Local synthetic verify-11836 passed the complete policy replay plus restore/reapply, including dark approval, 3 stored reminders and citation integrity. After that run, the new onboarding test reproduced a same-file retry failure with userEvent.upload. Cleared the file input after selection, blocked concurrent selections and exposed accessible feedback in src/app/onboarding/page.tsx. tests/onboarding-journey.test.tsx then passed alone. Do not add that test to the previous suite count. Full post-edit verification is pending.

First npm build attempt hit EPERM replacing the locked Prisma engine during browser tests. Separate pre-onboarding build session 22610 in %TEMP%/lk6build-38872 and post-edit build session 81944 in %TEMP%/lk5-parse5-isolated were launched with standalone HTTP and browser smoke chained on success. Neither is counted as passing here. Inspect exit status and .cache/tools/checkpoint6-build.log in each directory before restarting. Only the latter includes the onboarding fix. Build logs alone cannot prove smoke results. Avoid simultaneous Prisma generation and fixture processes sharing node_modules.

**Next** • Finish Phase 11 on current source, record results and report to user before Phase 12. Reconcile stale records during the independent audit. Hosted identity, OCR/storage/vector cleanup, real provider faithfulness, cost, delivery, CI, production database plans, rollout and restore remain UNVERIFIED. Review 18 moderate and 3 low production advisories, remaining raw logging and warning debt. Preserve the no-go release decision until supported.

### Phase 11 journey evidence and exact continuation

All results below are local. A component check or mocked provider does not prove a hosted journey. Do not treat the historical script flags as master phase numbers.

| Journey | Evidence and gaps |
| --- | --- |
| Onboarding | auth-flow provisioning tests and new six-step onboarding-journey component with mocked upload failure, retry and navigation. Real sign-in and browser completion open. |
| Multi-upload | categories-multifile-upload and quick-upload-multifile-ui cover limits and partial retry with doubles. Browser batch round trip open. |
| Extraction and indexing | verify-11836 PDF, DOCX, OCR, duplicate and interrupted capture. Vector worker tests use doubles. |
| Search | verify-11836 short receipt behind 101 distractors, scoped results and invalidation. Two capacity fixtures and --scale freshness checks. |
| Grounded questions | Verified quotations across generations and 96 retrieval labels. Live generated claims unverified. |
| Opening citations | Chromium verified passage and keyboard navigation, digest and page checks. |
| Comparison | Linked policy versions and saved comparison in policy replay. |
| Record edits | Persisted reminder corrections, stale mutation rejection and approved document edits. |
| Spending | record-spending, summaries, assistant currency and foreign-bill fixtures. No real account totals. |
| Reminder discovery and confirmation | Concurrent approvals, role revocation, stale proposal and three independent deadlines verified. |
| Delivery | Isolated PostgreSQL workers produced one notification. No third-party delivery. |
| Archive and restore | document-archive-workflow tests and policy applicability checks. Database restore separately passed. |
| Reprocessing | Failed job retried with new generation, interrupted runs reconciled and orphan removed. |
| Evidence packs | ZIP original comparison, redaction, role and stale revision checks passed. |
| Deletion and derived cleanup | Permanent deletion removed captures, invalidated evidence. Storage and vector failures tested with doubles. |

1. Read the entire handoff, AGENTS.md, engineering records and relevant installed Next guides. Check git status --short -uall, git diff --cached --stat, git diff --stat and git diff --check. Preserve all changes. Inspect running jobs first. If the previous command sessions are inaccessible use local logs and rerun unproven checks only.
2. Use the existing isolated copy after confirming parity with the worktree. It was checked against 1,060 files before the new onboarding test and both final onboarding files were copied over. Do not use the older build copy or instrumented dev directories as source. Keep all .env files out. The temporary helper scripts are local files outside Git. If missing, rebuild the isolated harness following the instructions below. Use PowerShell and stop on each nonzero native exit.

```powershell
$d = Join-Path $env:TEMP 'lk5-parse5-isolated'
if (!(Test-Path $d) -or (Get-ChildItem $d -Force -Filter '.env*')) { throw 'Missing or unsafe fixture' }
Set-Location $d
Get-Content .cache/tools/checkpoint6-build.log -Tail 20
# Only after the previous build exits, if build or smoke evidence is missing
node .cache/tools/run.mjs build
# Only on build success
node .cache/tools/replay.mjs
npm test -- --silent --runInBand --watch=false
npm run test:regression
npm run test:migrations
npm run type-check
npm run type-check:all
```

3. Run npm run lint and git diff --check from the original root. Repeat the relevant integration checks after fixes. The final onboarding change was not in verify-11836. Add browser coverage for the same-file retry if available. For a fresh isolated policy replay use these exact commands from the verified isolated copy. The manifest includes new source files that a tracked-only snapshot misses.

```powershell
$d=(Get-Location).Path
$env:PHASE0_INNGEST="$env:LOCALAPPDATA/npm-cache/_npx/84e0b49cabd4122d/node_modules/inngest-cli/bin/inngest.exe"
$env:PHASE0_CHROMIUM="$env:LOCALAPPDATA/ms-playwright/chromium-1228/chrome-win64/chrome.exe"
$env:PHASE0_OCR_LANGUAGE="$d/.cache/ck3tools/node_modules/@tesseract.js-data/eng/4.0.0/eng.traineddata.gz"
$env:PHASE0_FONT_FIXTURE="$d/.cache/tools/fonts.cjs"
$env:PHASE0_PGLITE_SOCKET="$d/.cache/tools/node_modules/@electric-sql/pglite-socket/dist/index.cjs"
@'
const fs=require("fs"),path=require("path"),crypto=require("crypto")
const name="verify-"+process.pid,p=".cache/evolution/"+name,files={}
fs.mkdirSync(p)
for(const base of ["src","public","prisma","next.config.mjs","package-lock.json","package.json","postcss.config.mjs","tailwind.config.ts","tsconfig.build.json","tsconfig.json"]){
fs.cpSync(base,p+"/"+base,{recursive:true})
for(const file of fs.statSync(base).isDirectory()?fs.readdirSync(base,{recursive:true}).map(f=>path.join(base,f)):[base]){
if(fs.statSync(file).isFile())files[file.replaceAll("\\","/")]=crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex")
}}
fs.symlinkSync(path.resolve("node_modules"),p+"/node_modules","junction")
fs.writeFileSync(p+"-snapshot.json",JSON.stringify({files}))
console.log(name)
'@ | Set-Variable script
$name=$script | node
if($LASTEXITCODE){exit 1}
$name
node scripts/evolution/phase-zero-policy-run.mjs $name --phase-seven
if($LASTEXITCODE){exit 1}
node scripts/evolution/phase-seven-restore.mjs $name
```

4. Before moving on, update HANDOFF.md, docs/engineering/EXECUTION_STATE.md and VERIFICATION.md with actual post-edit results, limitations, any failures and fixes, then report Phase 11. Phase 12 belongs to the next agent only. Independently audit against ca41deb and the original plan, including untracked files, update README, setup, deployment and the engineering records, rerun impacted gates and deliver the release decision. No remote action is authorized.

### Phase 11 • earlier run before handoff

Initial no-dotenv run passed 666 tests in 92 Jest suites, 38 regressions, 19 migrations, type-check and type-check:all. Root lint zero errors and 1,944 warnings. Local learned replay finished all 96 questions and five methods. verify-11836 full isolated policy, Chromium and forward/restore/reapply passed. First standalone build failed on Windows EPERM during Prisma generation while the fixture held the DLL. Separate copy started. New tests/onboarding-journey.test.tsx first passed with synthetic change but userEvent.upload reproduced a lost same-file retry (one call instead of two). src/app/onboarding/page.tsx now clears the input after selection, disables it during upload, announces errors and success, and omits raw network exceptions. The user-event test passed. Rebuild on final source after fixture shutdown. User explicitly stops work after Phase 11. Do not begin Phase 12.

### Phase 10 • scoped operational checks passed, Phase 11 next

src/lib/monitoring/database-probe.ts and src/app/api/v1/health/{route.ts,db/route.ts} bound public database waits to 3 seconds and correlate safe failure categories with X-Request-Id. Authentication, admin diagnostics and the underlying Prisma query are not cancelled by the timer. tests/health-route.test.ts verifies timeout, recovery and timer cleanup. npm test health-route release security-monitor ai-metrics passed 29, type-check:all passed. Empty synthetic environment rejected by scripts/validate-production-env.mjs as expected. Inspected .github/workflows/validation.yml. Prior isolated restore/reapply and unavailable provider checks passed. Remote CI, live credentials, alerting, cost and disaster recovery UNVERIFIED.

### Phase 9 • scoped cleanup passed, Phase 10 next

Reviewed 28 transaction call sites. src/lib/documents/processing-state.ts uses Prisma transaction and Document types, consolidates client lookup and normalizes legacy status without mutation. Explicit JSON serialization in src/lib/ai/document-processor.ts and documents/[id]/{no-ai-analysis,upload}/route.ts resolved five TS2322 errors exposed by stricter typing, including a remaining table type on first retry. Reused cancellation in src/lib/security/request-body.ts. tests/processing-state.test.ts adds malformed history coverage. Final npm run type-check:all and 45 Jest tests in seven suites passed. ESLint on processing-state, its test and request-body clean after removing an unused history binding. git diff --check clean. Existing broader type and lint debt remains.

### Phase 8 • isolated browser checks passed, Phase 9 next

verify-3884 --approval-only passed first edit, all three previews, simulated 503 retry, Enter submission, saved reminder count and edit/reload with three distinct stored dates. Checked light and dark layouts at 320/390/768/1440 including visual inspection of the 320 dark screenshot. phase-seven-restore.mjs passed forward and restore/reapply. Earlier verify-47856 passed navigation, keyboard, citation, preview and evidence checks before the fixed approval failure. Full replay due Phase 11. Hosted and physical device behavior UNVERIFIED.

### Phase 8 • hydration fix, Chromium recheck pending

verify-47856 and focused verify-19488 timed out on the deadline preview. Synthetic Chromium showed an empty due date while renewal and expiration persisted. scripts/evolution/phase-zero-policy-run.mjs now supports --approval-only. scripts/evolution/phase-zero-browser.mjs captures preview failures, dispatches input/change and checks dark mode after reload. src/components/documents/vault-document-review.tsx uses useMounted to lock SSR edits until hydration. tests/vault-approved-review.test.tsx verifies initial read-only state and interactive unlock. Isolated Jest 22 focused cases before the fix, then all 5 review cases passed. verify-3884 running.

### Phase 7 • local performance checks passed, Phase 8 next

phase-zero-policy-run.mjs --phase-seven-capacity verify-34288 and verify-43344 passed 384 warm requests total with 12 and 720 documents at concurrency 1/4/8 and no visual failures. Search returned identical payload sizes. Concurrent build load affected the first run. No causal HTTP speedup claim. PERFORMANCE.md records measured results and remaining bottlenecks. Hosted throughput UNVERIFIED. Next resolve verify-47856 deadline preview timeout.

### Phase 7 • insight scan optimization

src/lib/insights/detect.ts skips benefit extraction when overlap is impossible. npm test -- --silent --runInBand action-center record-insights passed 7 including shared asset and expired policy cases. Separate 400-document timing and result comparison in PERFORMANCE.md. Capacity builds predate this edit.

### Phase 7 • active, paired capacity builds pending

src/app/api/v1/search/global/route.ts selects only rendered fields and folds extracted text once. tests/document-archive-workflow.test.ts checks earliest hit and field selection. scripts/retrieval/evaluate.mjs --scale checks immediate update, archive, deletion and replacement at 100/500/2000 rows. All passed, plus npm run type-check:all and 32 focused Jest cases across search/archive, cache, loading and availability. Isolated runs verify-34288 and verify-43344 measure before and after. See docs/engineering/PERFORMANCE.md.

### Phase 6 • scoped privacy fixes verified, Phase 7 next

src/lib/api-errors.ts, src/app/api/v1/account/delete/{route.ts,cancel/route.ts}, src/app/api/v1/documents/[id]/download/route.ts remove raw exception logs and generic development responses containing provider details. tests/e2e-audit-workflow.test.ts exercises synthetic exception redaction. npm test security tenant billing release-routes account-deletion storage-private auth permission share passed 56, then e2e-audit-workflow account-deletion-assets passed 9. type-check:all passed. verify-47856 passed workspace, viewer, revocation, signed webhook replay, private originals and evidence redaction before the log edits. Later browser assertion timed out on three-date preview, investigate in Phase 8. npm audit --omit=dev --json exited 1 with 18 moderate, 3 low and zero high or critical. Additional raw exception logging elsewhere remains open. Hosted permissions, signed URL enforcement, provider retention and live delivery UNVERIFIED.

### Phase 5 • local lifecycle passed, Phase 6 next

The first isolated policy run verify-45656 failed HTTP 400 on two synthetic assets lacking currency. scripts/evolution/phase-zero-policy.mjs now supplies USD without changing validation. verify-47856 (phase-zero-policy-run.mjs --phase-seven) passed upload, job progress, failed retry, duplicate delivery, PDF offsets, DOCX, configured local OCR, interrupted recovery, orphan removal, archive, permanent deletion, capture removal and inaccessible evidence. Broader replay continues. Isolated npm run type-check:all passed. Post-fix Jest document upload vector capture storage passed 117 and account-deletion-assets vault-operations assistant-vault-subscription-fallback passed 27. Vector and storage failures use doubles. Hosted cleanup and real delivery UNVERIFIED.

### Phase 5 • active, synthetic browser replay running

src/lib/documents/process-capture.ts now awaits both persistence transactions inside the catch boundary. Rejections previously missed retry scheduling and could strand a RUNNING lease for ten minutes. tests/capture-retry.test.ts checks ordinary and changed-source failures and lost ownership. Isolated npm test -- --silent --runInBand document upload vector capture storage passed 114 before this edit. capture-retry passed 4 after it. verify-45656 started before this fix. Repeat on final sources in Phase 11.

### Phase 4 • local checks passed, Phase 5 next

Reverified existing backend without schema edits. Isolated node --import tsx scripts/retrieval/postgres-journey.mjs passed native concurrent confirmations, stale edit rejection, one notification for six workers and three deadlines for five approvals. A competing update hit the expected 200 ms lock timeout during index creation and succeeded after commit. Schedule a write window. npm run test:migrations passed 19 including browser roles and constraints. Jest release-routes workspace-summary personal-records assistant-history vault-operations reminder-deadlines reminder-calendar-links passed 76 tests including contracts and pagination. scripts/retrieval/evaluate.mjs --scale EXPLAIN ANALYZE showed bitmap and long-document indexes plus a remaining sequential scan for the mixed identifier. Hosted rollout and plans UNVERIFIED.

### Phase 3 • local checks passed, Phase 4 next

src/lib/security/request-body.ts and src/app/api/v1/ai/assistant/route.ts propagate the combined deadline into pending body reads and release locks. tests/assistant-route.test.ts covers stalled streams. Inspected provider timeout, serializable action revalidation and history. Isolated npm test -- --silent --runInBand assistant vault-root-batch analysis-provider passed 65 including permissions, history, follow-ups, budget, cancellation, confirmation and failure reporting. npm run type-check:all passed. First loopback connection denied, authorized repeat of scripts/retrieval/assistant-journey.mjs passed ownership, stale approval and replay. DB commits deliberately stay outside abort races. Live streaming disconnect, provider cost and delivery remain UNVERIFIED.

### Phase 2 • local evaluation complete, Phase 3 next

Phase 0 complete and Phase 1 locally verified per HANDOFF Checkpoint 5. This supersedes stale execution labels. Production blocked. Preserved 154 paths. Integrated scripts/retrieval/{evaluate.mjs,local-models.mjs,local-models.py} and documented all five methods in docs/engineering/RETRIEVAL_EVAL.md. Real CPU MiniLM and cross-encoder inference passed twice across 96 synthetic questions. Holdout dense recall@5 1 versus lexical .9231. Both recovered .8125 of literal labels. Reranking raised median to 177 ms without improving support. No production switch. Tokenizers 1.0.0 failed padding setup, 0.22.2 worked. npm run test:regression passed 38 including scoped PostgreSQL, version and page checks. Isolated Jest assistant-vault-subscription-fallback and assistant-citation-navigation passed 18 including sums, incomplete evidence and conflicts. Generated answers, hosted vectors, live ingestion and provider cost UNVERIFIED. No paid calls. Next verify assistant body cancellation and stale action reporting.
















## Checkpoint 5 • December 22

**Production blocked. Phase 0 baseline complete. Phase 1 local checks passed, legacy data and hosted checks remain open. Phases 2–11 partial. Phase 12 review open.** Resume Phase 3. Phase 2 local checkpoint reached. Learned ranking and external integrations are still blocked. The protected engineering execution record could not be refreshed after two approval timeouts. This file contains the latest evidence. Tests from later phases verify specific behavior only. Preserve the full scoped diff from ca41deb. The current local configuration and preview can reach live Supabase. Use clean isolated fixtures with no dotenv files. No deployment, push, data rewrite, destructive operations or paid calls.

### Phase 2 local checkpoint

Phase 1 closed locally with all 647 Jest tests, 37 regression tests, 19 migrations, both TypeScript scopes and lint (1,955 warnings, zero errors). Live and legacy-data limits below remain open. The new Phase 2 multi-invoice fixture binds a reference to its own page in both assistant and document chat. All 38 regressions and 647 Jest tests passed on that change. The 96-question offline comparison passed, with lexical holdout recall@5 0.9231 and literal coverage 0.8125. See docs/engineering/RETRIEVAL_EVAL.md. Dense uses a proxy. In assistant/search.ts a failed retrieval path used to discard independent hits. Metadata and lexical paths now degrade separately with warnings and scoped verification. The original outage fixture still returned usable metadata. Added separate partial and total outage cases. A case-sensitive invoice parser failed two tests before correction. The final npm test run passed 653 tests in 92 suites. All 38 Node regressions and 19 migrations passed. Both TypeScript scopes and lint passed with zero errors and 1,955 warnings before the final regex flag correction. git diff --check passed. invoice-sum.ts handles explicit named invoices with complete text, unique evidence, precise currency grouping and conflict abstention. General arithmetic and generated claim quality remain UNVERIFIED.

Public model metadata was readable but approval timed out for both model files and CPU inference wheels despite explicit user approval. No provider calls or learned evaluation results. Do not repeat approval requests in this session. Evaluation scripts in the temporary test copy were syntax checked only. The tracked evaluation uses a proxy. RETRIEVAL_EVAL.md has the fresh five-method tables. The 2,000-row local SQL medians were 39.13 to 2.33 ms and 33.31 to 16.01 ms. These are candidate timings only.

### Phase 3 active

The 20-second request deadline now covers authentication, account, rate, bounded body and quota reads in src/app/api/v1/ai/assistant/route.ts. tests/assistant-route.test.ts verifies that cancellation during four stalled checks prevents retrieval, charging and history writes. Latest isolated run passed 657 Jest tests in 92 suites, npm run type-check:all and 38 Node regressions. Next check body stream cleanup, stale confirmations, provider interruption and truthful action reporting. Repeat lint, build and browser checks on final sources. Keep database commits outside cancellation races.

### Phase 1 local checkpoint

| Requirement | Evidence and next check |
| --- | --- |
| 1.1 Currency | Shared schemas require currency on asset, subscription and bill creation. Stored Float precision remains open. |
| 1.2 Subscriptions | Recurring eligibility tested. Added conversion guards for inactive and pre-start plans. Subscription conversion tests cover trial, cancelled, paused, expired and pre-start dates. |
| 1.3 Document discovery | 1,001-document and 103-policy fixtures passed. Partial extraction and processing limits disclosed. |
| 1.4 Reminders | Tests cover linked record suppression, duplicate conversion, local days and scheduler boundaries. Page 2 and retry UI tests passed. Explicit midnight remains ambiguous in legacy rows. |
| 1.5 Accuracy | Stale approval, failed reads and paid timestamp checks passed. No guessed citation pages in the active assistant search path. Generated claim evaluation remains in Phase 2. |

Work in numerical order from Phase 0 through Phase 12. Resume the earliest unfinished phase. Before advancing, record each requirement, changed files, checks, failures and remaining blockers in HANDOFF.md and EXECUTION_STATE.md. Report the phase result to the user. Only defer externally blocked checks after exhausting local work. Keep them open and revisit when available. Later test runs never advance the active phase.

### Conversion and local days

Conversion rechecks workflow approval and tenant activity inside the serializable transaction. The document, kind and day identify the reminder. Preserve historical reminders and report skipped scheduling. Structured records own matching suggestions. Date-only markers retain calendar dates while timed reads use the profile zone on list, detail, dashboard and assistant paths. Alerts use the recipient zone. Invalid or missing zones fall back to UTC. No existing rows were rewritten.

### Phase 1 final local verification

The last source change fixed stale processing status checks in vault-evidence-source.ts, assistant/search.ts, assistant/tools.ts and document-chat/route.ts. Current and legacy status names are checked at initial retrieval and again at citation verification. Failed, queued, cancelled and in-progress text cannot support new citations. Document chat discloses its bounded search. The tests in assistant-vault-subscription-fallback.test.ts bring the Jest count to 647 in 92 suites. Both TypeScript scopes and 37 regressions passed. See below for the scope of the earlier browser and build checks.

### Verified changes

- Phase 1. Date validation now rejects invalid and ambiguous calendar values before normalization. Explicit clearing remains possible on optional dates. A date-only range includes its final UTC day. Chat and suggestions no longer invent 09:00 UTC for extracted dates. Explicit times retain instant semantics. Inconsistent paidAt writes are rejected, and historical payment timestamps exclude settled bills from unpaid totals and suggestions. Renewal suggestions skip one-time plans and dates before the start. Scoped record attachments omit stale receipts. Warranty suggestions no longer rescan assets for warranties already processed.
- Phase 2. The old SQL matched partial identifiers before limiting candidates. Exact token boundaries now apply before LIMIT. The 60-collision fixture, all eight retrieval tests and all 96 offline labels passed. See the updated retrieval evaluation. Blind coverage remains 11/14. Dense retrieval is a proxy. Generated answer quality and production cost remain UNVERIFIED.
- Phases 3–6. Records and assistant updates share payment validation and preserve assistant field restrictions. Confirmed isolated assistant ownership, stale changes, delivery, mixed money and replay checks. PostgreSQL 18.3 produced three reminders across five concurrent document approvals, one reminder for five concurrent assistant confirmations and one notification across six workers. No new migration. Parser patch 8.1.1 was verified with a fresh npm install on Node 24, Cheerio, DOMPurify, rehype-raw and Next. npm audit production results changed from 7 high, 17 moderate, 3 low to 0 high, 18 moderate, 3 low. Both had zero critical. Refresh installed dependencies from the lockfile before further testing. The existing checkout node_modules may still have the old parser.
- Earlier performance and validation evidence is retained below. Use the Phase 1 verification section for current results.
- Phase 12. Audit still open. Consult the issue register and feature matrix for hosted and local gaps.

### Next work in order

1. Verify git status, staged and unstaged diffs, git log and the current manifest before editing. Read AGENTS.md, engineering records and installed Next.js docs. Compare the latest handoff with the working tree. Do not use old session numbers as release evidence.
2. Phase 1 local checkpoint passed. Preserve the existing Float storage and UTC-midnight convention pending real data validation. Legacy records cannot distinguish explicit midnight from a date alone. Do not rewrite stored user data or claim live delivery.
3. Phase 2 needs independent embeddings, reranking, version conflicts and claim-support labels beyond proxies. Continue external-independent work through Phases 3–12. Hosted staging must be separate from the live project. Real Clerk, Stripe, Inngest, Resend, private storage, vector deletion, provider behavior, backup restore, retention, alerts and load remain UNVERIFIED. Do not claim release readiness.

Phase 1 verification • December 22. In the clean no-dotenv copy, npm test -- --runInBand --silent passed 641 tests across 92 suites, npm run test:regression passed 37 and npm run test:migrations passed 19. Both TypeScript scopes passed. npm run lint initially caught state updates from an effect. The suggestion badge now uses the existing React Query client. Final lint passed with 1,955 warnings and zero errors. The initial search timer sometimes reset page 2. Debounce now runs only for changed search text and repeated pagination checks passed. git diff --check passed. The isolated production build and standalone smoke passed 12 HTTP probes and Chromium widths 375, 768, 1440. A follow-up added profile timezones to reminder mutations, preserved unchanged alert schedules and blocked snoozing closed reminders. Its initial run passed 642 of 643 tests. The mock needed the added timezone argument. The rerun passed all 643 tests in 92 suites and both TypeScript scopes. Reminder dispatch asserts that the stored profile zone and zero-day notice reach the service. The build and smoke results precede this final small batch.

The isolated PGlite assistant journey passed the linked payment, ineligible conversion, stale approval, archive and 103-policy cases. An initial loopback connection failure required a sandbox-approved repeat. The 1,001-document Jest fixture found document 101 and disclosed the 1,000-document bound and partial extraction. A 16-million-character fixture confirmed processing stops before an oversized document. The fetch still retrieves up to 32 full rows. This is a processing budget, not a database transfer limit.

Chromium initially stopped on a transient Windows EBUSY. The bounded retry fixed the startup race. The isolated browser and restore replay passed before the final timezone, pagination and comparison edits. Verified local OCR, retry recovery, role checks, evidence packs and three independent deadlines through edit and retry. Real service delivery and hosted journeys remain UNVERIFIED.

## Isolated test instructions

1. Use a no-dotenv snapshot with **all** current source including new files. Generate Prisma with `npm run db:generate` inside the copy. Run `npm run type-check`, `npm run type-check:all`, `npm test -- --runInBand --silent`, `npm run test:regression`, `npm run test:migrations`, `npm run lint` and `npm run build`. Use fixture URLs and synthetic Clerk settings for build and smoke. Never start a dev server with this checkout’s configured credentials.
2. For isolated integration set `PHASE0_PGLITE_SOCKET` to the absolute `@electric-sql/pglite-socket@0.1.3/dist/index.cjs` path and run `node --import tsx scripts/retrieval/assistant-journey.mjs`. The optional Windows native test uses `npm install --prefix .cache/ck3tools --no-audit --no-fund --ignore-scripts --no-save @embedded-postgres/windows-x64@18.3.0-beta.17 pg@8.16.3 @tesseract.js-data/eng@1.0.0` in an isolated tools folder and `node --import tsx scripts/retrieval/postgres-journey.mjs`. It creates a new loopback cluster and stops it. Never commit fixture directories, logs, browser captures or generated passwords.
3. The local browser runner needs a fresh snapshot with a matching snapshot JSON, local node_modules, `PHASE0_INNGEST`, `PHASE0_CHROMIUM`, `PHASE0_OCR_LANGUAGE`, `PHASE0_FONT_FIXTURE` and the socket above. Run `node scripts/evolution/phase-zero-policy-run.mjs <snapshot> --phase-seven` then `node scripts/evolution/phase-seven-restore.mjs <snapshot>`. See scripts/evolution/phase-zero-local.mjs. Do not reuse a previously instrumented copy as pristine source.

## Original requirements and deliverables

Continue the implementation autonomously across the full stack. Investigate actual runtime paths and independently reproduce reports before making changes. Fix defects and add regression tests. Protect data and unrelated work, avoid rewrites and new dependencies without measurements, and never weaken checks, suppress errors, fabricate results or claim success from compilation alone. Report each phase in order, including remaining work between phases. Cross-phase testing does not advance the completion count.

The [original scope and acceptance criteria](docs/engineering/MASTER_PLAN.md) govern this work. At final review deliver the executive summary, prioritized issue register, confirmed fixes, architecture and removals, retrieval design, DB and migration changes, before/after performance, RAG evaluation, test outcomes, setup and deployment guide, blockers, readiness decision and next priorities. Document root cause, affected files, solution, evidence and limitations per major fix. Keep the README accurate and distinguish implemented, isolated, hosted, failed, blocked and proposed work.

## Authoritative phase map and acceptance criteria

| Phase | User scope and expected evidence |
| --- | --- |
| 0 Complete codebase investigation | Trace UI, APIs, jobs, persistence, integrations and release controls. Baseline build, types, lint, tests and prioritized issue register. |
| 1 Business logic and data correctness | Currency precision and recurring totals, document coverage, independent deadlines, snooze, time zones, failed reads, stale data. Regressions for confirmed defects. |
| 2 Production-grade RAG and retrieval | Ingestion, OCR, provenance, indexing, scoped full-corpus lexical, dense, metadata and structured paths, fusion, reranking, follow-ups, conflicts, verified citations, abstention. Compare five methods on at least 50 labels plus holdout. Disclose proxies and missing provider measurements. |
| 3 AI assistant and agent reliability | Bounded cancellable work, tool permissions and validation, history, contextual follow-ups, budgets, approval, revalidation, replay and honest status. |
| 4 Backend and database engineering | Contracts, authorization, concurrency, transactions, pagination, database plans, safe migrations. |
| 5 Document processing and background jobs | Upload through deletion, retries, interruption, deduplication, progress, vector and storage consistency. |
| 6 Application security and privacy | Synthetic workspace isolation, permissions, revocation, provider data, logging, retention and delivery controls. |
| 7 Performance and scalability | Paired measurements using growing workloads, correctness and freshness checks. |
| 8 Frontend, UX and product quality | Navigation, feedback, accessibility, responsive themes, preview, citations and recovery in browsers. |
| 9 Code quality and architecture cleanup | Confirm references before removal. Consolidate duplicate logic, stale comments and unsafe types. |
| 10 Observability and production readiness | Safe tracing, health, failures, configuration, CI, recovery and cost boundaries. |
| 11 Comprehensive testing | Check all 15 journeys below and run full available gates after changes. |
| 12 Independent final audit | Reinspect actual combined diff and results, fix regressions, update README, setup, deployment, issue register, metrics, evidence, limitations and next priorities. |

Phase 11 journeys in order are onboarding, multi-upload, extraction and indexing, search, grounded questions, opening citations, comparison, record edits, spending, reminder discovery and confirmation, delivery, archive and restore, reprocessing, evidence packs, deletion and derived-data cleanup. Record isolated, hosted, failed and UNVERIFIED outcomes separately.

## Implementation and decisions preserved

- **Money and dates** — `records/spending.ts` annualizes actual recurring commitments in integer minor units by currency, then rounds the monthly equivalent. No FX. Trials, paused, cancelled, expired, future and one-time plans do not contribute. Next payment is a schedule hint. Dashboard, personal records, insights and assistant share calculations. Failed summaries are unavailable. Legacy ambiguous currency symbols cannot silently join USD.
- **Latest Phase 1 work** — Heuristic extraction previously guessed USD and printed a missing total as 0.00. It now preserves explicit zero and three-decimal amounts, leaves ambiguous currency and mixed totals unresolved, and uses calendar validation. Record conversion leaves missing prices blank. Uncalibrated percentages were removed from document review. The legacy numeric extraction field now describes literal text matches or term coverage. Edited fields lose stale quotes. This does not establish semantic correctness. No existing data was rewritten.
- **Approval** — The old document approval picked the first date. A serializable transaction now creates independent payment, renewal and expiration reminders. The shared organization, source, kind and day identity prevents duplicate creation across current assistant, suggestions and approval paths. The response keeps the first link for compatibility and adds `createdReminders`. The UI previews dates and reports the actual count. Suggestions use bounded batches. Filtering and dispatch recheck active status, snooze, preferences and overdue settings. Legacy random IDs still warrant testing.
- **Search and chat** — `/chat` → `/api/v1/ai/assistant` → orchestrator → scoped tools, `search.ts`, `retrieval.ts`, `passage-selection.ts`. PostgreSQL lexical and identifier queries can discover sources missed by dense retrieval. Structured queries handle totals and catalog questions. Fusion, deduplication and literal evidence checks preserve identifiers, available pages, offsets and revisions. Citation clicks open the verified passage. Limited results are disclosed. The 20-second request budget, actor history, permission checks, confirmation intents, stale revision checks and replay handling constrain execution. Provider routing separates credentials, validates output, propagates cancellation and avoids raw provider errors. No provider-backed quality claim.
- **API, workers and UI** — Guarded document edits protect server-owned processing and embedding state. Changed document, reminder and conversation routes validate scope and errors. Capture and vector jobs handle retries and stale runs. Assistant request IDs and usage metadata support investigation. The browser replay exposed early native form submission losing the selected document. Send now waits for hydration. Updated stale file-picker and undated reminder fixtures exercise multiple selection and clarification before a dated approval.
- **Database** — `20261222090000_assistant_lexical_index` adds partial GIN and long-text indexes. Keep the expression aligned with query SQL. PostgreSQL 18.3 held ShareLock during the test transaction. A competing update hit the 200 ms lock timeout and succeeded after commit. Use an approved maintenance window after drift checks, backup and restore drill. No hosted migration, deployment or push was performed. Checkpoint 5 updated the parse5 override and both lockfiles.



## Outstanding gates in phase order

1. Phase 1 local gate passed. Revisit outstanding data risks with authorized representative staging data. Preserve existing Float rows, the UTC-midnight date convention and unknown legacy currencies. Migration needs representative data and a reversible rollout. The mutation and important date follow-up passed the local tests. Repeat build and browser checks on the final release candidate.
2. Independent embeddings and reranking, full claim support and version conflicts. Holdout lexical recall@5 .9231, literal precision 1, coverage .8125, abstention 1. Previously blind coverage .7857. These are offline proxy results.
3. Bound outstanding database and billing calls. Verify streaming, disconnect and confirmation retries.
4. Check hosted drift, index locking and write isolation. Local PostgreSQL 18.3 produced three reminders for five concurrent approvals, one reminder across five assistant confirmations and one delivery across six workers.
5. Check connected object, worker, OCR, reprocessing, vector and deletion lifecycles.
6. Review remaining advisories and hosted retention, revocation and identity boundaries.
7. Measure realistic loads. Isolated SQL medians at 2,000 rows changed from 60.68 to 4.42 ms and 57.68 to 28.50 ms. New native index build and long search were 333.47 and 654.65 ms under concurrent checks. Do not infer hosted speed from these timings.
8. Cover remaining themes, devices, keyboard and recovery paths.
9. Resolve remaining lint warnings and verify runtime references before cleanup.
10. Exercise actual alert delivery, recovery and restore controls on dedicated staging.
11. Recheck all 15 journeys after implementation. Keep synthetic and live evidence separate.
12. Perform an independent review of all deltas and release gates. Production remains blocked.

## Modified files since ca41deb

174 scoped paths including untracked files

```text
.github/workflows/validation.yml
AGENTS.md
HANDOFF.md
README.md
bun.lock
docs/DEPLOYMENT.md
docs/engineering/CODEBASE_MAP.md
docs/engineering/EXECUTION_STATE.md
docs/engineering/FEATURE_MATRIX.md
docs/engineering/FINAL_AUDIT.md
docs/engineering/ISSUES.md
docs/engineering/MASTER_PLAN.md
docs/engineering/PERFORMANCE.md
docs/engineering/RETRIEVAL_EVAL.md
docs/engineering/VERIFICATION.md
docs/evolution/EXECUTION_STATE.md
docs/evolution/ISSUES.md
eslint.config.mjs
jest.config.cjs
package-lock.json
package.json
prisma/migrations/20261222090000_assistant_lexical_index/migration.sql
scripts/evolution/phase-one-acceptance.mjs
scripts/evolution/phase-seven-restore.mjs
scripts/evolution/phase-zero-browser.mjs
scripts/evolution/phase-zero-policy-run.mjs
scripts/evolution/phase-zero-policy.mjs
scripts/retrieval/assistant-journey.mjs
scripts/retrieval/baseline.mjs
scripts/retrieval/blind.mjs
scripts/retrieval/challenge.mjs
scripts/retrieval/corpus.mjs
scripts/retrieval/evaluate.mjs
scripts/retrieval/holdout.mjs
scripts/retrieval/local-models.mjs
scripts/retrieval/local-models.py
scripts/retrieval/postgres-journey.mjs
scripts/retrieval/proxy.mjs
scripts/validate-production-env.mjs
src/app/api/v1/account/delete/cancel/route.ts
src/app/api/v1/account/delete/route.ts
src/app/api/v1/ai/assistant/route.ts
src/app/api/v1/ai/document-chat/route.ts
src/app/api/v1/conversations/[id]/route.ts
src/app/api/v1/conversations/route.ts
src/app/api/v1/cron/process-reminders/route.ts
src/app/api/v1/dashboard/navigation/route.ts
src/app/api/v1/dashboard/overview/route.ts
src/app/api/v1/documents/[id]/download/route.ts
src/app/api/v1/documents/[id]/intelligence/approve/route.ts
src/app/api/v1/documents/[id]/intelligence/convert/route.ts
src/app/api/v1/documents/[id]/intelligence/route.ts
src/app/api/v1/documents/[id]/no-ai-analysis/route.ts
src/app/api/v1/documents/[id]/route.ts
src/app/api/v1/documents/[id]/upload/route.ts
src/app/api/v1/health/db/route.ts
src/app/api/v1/health/route.ts
src/app/api/v1/records/summary/route.ts
src/app/api/v1/reminders/[id]/complete/route.ts
src/app/api/v1/reminders/[id]/dismiss/route.ts
src/app/api/v1/reminders/[id]/failure.ts
src/app/api/v1/reminders/[id]/reopen/route.ts
src/app/api/v1/reminders/[id]/route.ts
src/app/api/v1/reminders/[id]/snooze/route.ts
src/app/api/v1/reminders/preferences/route.ts
src/app/api/v1/reminders/process-due/route.ts
src/app/api/v1/reminders/route.ts
src/app/api/v1/reminders/suggestions/approve/route.ts
src/app/api/v1/reminders/suggestions/route.ts
src/app/api/v1/search/global/route.ts
src/app/documents/[id]/page.tsx
src/app/layout.tsx
src/app/onboarding/page.tsx
src/app/subscriptions/page.tsx
src/components/assistant/lifekeeper-assistant.tsx
src/components/dashboard/dashboard-stats.tsx
src/components/dashboard/upcoming-activity.tsx
src/components/documents/vault-document-detail.tsx
src/components/documents/vault-document-review.tsx
src/components/documents/vault-library.tsx
src/components/navigation/notification-popover.tsx
src/components/records/assets-panel.tsx
src/components/records/bills-panel.tsx
src/components/records/convert-document-dialog.tsx
src/components/records/important-dates-panel.tsx
src/components/records/personal-records-hub.tsx
src/components/records/subscriptions-panel.tsx
src/components/records/types.ts
src/components/reminders/ai-suggestions-dialog.tsx
src/components/reminders/calendar-view.tsx
src/components/reminders/create-edit-reminder-dialog.tsx
src/components/reminders/notification-preferences-dialog.tsx
src/components/reminders/reminder-detail-drawer.tsx
src/components/reminders/reminders-dashboard.tsx
src/components/reminders/snooze-reminder-dialog.tsx
src/components/reminders/timeline-view.tsx
src/components/reminders/types.ts
src/lib/ai/ai-service-manager.ts
src/lib/ai/assistant/invoice-sum.ts
src/lib/ai/assistant/orchestrator.ts
src/lib/ai/assistant/passage-selection.ts
src/lib/ai/assistant/reminder-date.ts
src/lib/ai/assistant/retrieval.ts
src/lib/ai/assistant/search.ts
src/lib/ai/assistant/tools.ts
src/lib/ai/assistant/types.ts
src/lib/ai/assistant/write-intents.ts
src/lib/ai/document-processor.ts
src/lib/ai/intelligence/approval-service.ts
src/lib/ai/intelligence/extractor.ts
src/lib/ai/intelligence/types.ts
src/lib/ai/services/base-analyzer.ts
src/lib/ai/services/embedding-service.ts
src/lib/ai/services/simple-ai-client.ts
src/lib/ai/services/vector-search.ts
src/lib/ai/utils/ai-request-executor.ts
src/lib/ai/vault-evidence.ts
src/lib/api-errors.ts
src/lib/chat/conversation-schema.ts
src/lib/dashboard/navigation.ts
src/lib/documents/capture-jobs.ts
src/lib/documents/policy-versions.ts
src/lib/documents/process-capture.ts
src/lib/documents/processing-state.ts
src/lib/documents/update-schema.ts
src/lib/documents/vault-evidence-source.ts
src/lib/inngest/functions/vectorize-document.ts
src/lib/insights/detect.ts
src/lib/monitoring/database-probe.ts
src/lib/queries/records-summary.ts
src/lib/records/convert-document.ts
src/lib/records/schemas.ts
src/lib/records/service.ts
src/lib/records/spending.ts
src/lib/reminders/ai-suggestions.ts
src/lib/reminders/calendar.ts
src/lib/reminders/deadlines.ts
src/lib/reminders/scheduler.ts
src/lib/reminders/service.ts
src/lib/reminders/types.ts
src/lib/security/request-body.ts
tests/analysis-provider.test.ts
tests/assistant-citation-navigation.test.tsx
tests/assistant-client.test.tsx
tests/assistant-history.test.ts
tests/assistant-module.test.ts
tests/assistant-route.test.ts
tests/assistant-vault-subscription-fallback.test.ts
tests/audit-security-poc.test.ts
tests/calendar-deadlines.test.ts
tests/capture-retry.test.ts
tests/convert-document-tx-timeout.test.ts
tests/document-archive-workflow.test.ts
tests/document-intelligence.test.ts
tests/e2e-audit-workflow.test.ts
tests/health-route.test.ts
tests/onboarding-journey.test.tsx
tests/personal-records.test.ts
tests/processing-state.test.ts
tests/record-insights.test.ts
tests/record-spending.test.ts
tests/regression/assistant-retrieval.test.ts
tests/regression/clerk-proxy.test.ts
tests/regression/production-env.test.ts
tests/release-reminders.test.ts
tests/reminder-calendar-links.test.tsx
tests/reminder-deadlines.test.ts
tests/reminder-dispatch.test.ts
tests/reminders-module.test.ts
tests/test-env.cjs
tests/vault-approved-review.test.tsx
tests/vault-root-batch-reminders.test.ts
tests/vectorization-worker.test.ts
tests/workspace-summary-availability.test.ts
```
