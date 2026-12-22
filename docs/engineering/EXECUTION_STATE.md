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

### Phase 11 • active, final build and suite pending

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

**Production blocked. Phase 0 baseline complete, Phases 1–11 partial, Phase 12 review open.** Resume the original phase sequence at Phase 1. Tests from later phases verify specific behavior only. Preserve the full scoped diff from ca41deb. The current local configuration and preview can reach live Supabase. Use clean isolated fixtures with no dotenv files. No deployment, push, data rewrite, destructive operations or paid calls.

### Phase 1 in progress

| Requirement | Evidence and next check |
| --- | --- |
| 1.1 Currency | Shared schemas require currency on asset, subscription and bill creation. Stored Float precision remains open. |
| 1.2 Subscriptions | Recurring eligibility tested. Added conversion guards for inactive and pre-start plans. Verify subscription conversion cases. |
| 1.3 Document discovery | Verify exhaustive and bounded answers beyond 100 items. |
| 1.4 Reminders | Tests cover linked record suppression, duplicate conversion, local days and scheduler boundaries. Verify calendar navigation and explicit midnight. |
| 1.5 Accuracy | Stale approval, failed reads and paid timestamp checks passed. Review unsupported claims. |

Work in numerical order from Phase 0 through Phase 12. Resume the earliest unfinished phase. Before advancing, record each requirement, changed files, checks, failures and remaining blockers in HANDOFF.md and EXECUTION_STATE.md. Report the phase result to the user. Only defer externally blocked checks after exhausting local work. Keep them open and revisit when available. Later test runs never advance the active phase.

### Conversion and local days

Conversion rechecks workflow approval and tenant activity inside the serializable transaction. The document, kind and day identify the reminder. Preserve historical reminders and report skipped scheduling. Structured records own matching suggestions. Date-only markers retain calendar dates while timed reads use the profile zone on list, detail, dashboard and assistant paths. Alerts use the recipient zone. Invalid or missing zones fall back to UTC. No existing rows were rewritten.

### Verified changes

- Phase 1. Date validation now rejects invalid and ambiguous calendar values before normalization. Explicit clearing remains possible on optional dates. A date-only range includes its final UTC day. Chat and suggestions no longer invent 09:00 UTC for extracted dates. Explicit times retain instant semantics. Inconsistent paidAt writes are rejected, and historical payment timestamps exclude settled bills from unpaid totals and suggestions. Renewal suggestions skip one-time plans and dates before the start. Scoped record attachments omit stale receipts. Warranty suggestions no longer rescan assets for warranties already processed.
- Phase 2. The old SQL matched partial identifiers before limiting candidates. Exact token boundaries now apply before LIMIT. The 60-collision fixture, all eight retrieval tests and all 96 offline labels passed. See the updated retrieval evaluation. Blind coverage remains 11/14. Dense retrieval is a proxy. Generated answer quality and production cost remain UNVERIFIED.
- Phases 3–6. Records and assistant updates share payment validation and preserve assistant field restrictions. Confirmed isolated assistant ownership, stale changes, delivery, mixed money and replay checks. PostgreSQL 18.3 produced three reminders across five concurrent document approvals, one reminder for five concurrent assistant confirmations and one notification across six workers. No new migration. Parser patch 8.1.1 was verified with a fresh npm install on Node 24, Cheerio, DOMPurify, rehype-raw and Next. npm audit production results changed from 7 high, 17 moderate, 3 low to 0 high, 18 moderate, 3 low. Both had zero critical. Refresh installed dependencies from the lockfile before further testing. The existing checkout node_modules may still have the old parser.
- Phases 7–11. At 2,000 rows median candidate SQL changed from 60.68 to 4.42 ms for deductible and 57.68 to 28.50 ms for the identifier workload. Standalone snapshot passed 12 HTTP probes and Chromium 375/768/1440. 619 Jest tests in 92 suites, 37 Node regressions and 19 migrations passed on the updated tree. The first build passed before the last reminder edits. Windows locked the loaded Prisma DLL on a repeat. Webpack rerun uses the generated client from the identical source schema. The first browser harness timed out due to a cross-drive Next path, then moved to the same drive.
- Phase 12. Audit still open. Consult the issue register and feature matrix for hosted and local gaps.

### Next work in order

1. Verify git status, staged and unstaged diffs, git log and the current manifest before editing. Read AGENTS.md, engineering records and installed Next.js docs. Reconcile pending verification below. Do not use old session numbers as release evidence.
2. Phase 1 remains active. Check timezone consistency on remaining surfaces, explicit midnight vs date-only persistence, legacy contradictions, document coverage, currency precision and non-invented claims. Add representative migration, validation and UI cases before changing stored semantics. Continue the open items in each phase below. Preserve working functionality and user data.
3. Phase 2 needs independent embeddings, reranking, version conflicts and claim-support labels beyond proxies. Continue external-independent work through Phases 3–12. Hosted staging must be separate from the live project. Real Clerk, Stripe, Inngest, Resend, private storage, vector deletion, provider behavior, backup restore, retention, alerts and load remain UNVERIFIED. Do not claim release readiness.

Phase 1 local evidence on December 22. In an isolated no-dotenv copy, npm test -- --runInBand --silent passed 632 tests (92 suites), npm run test:regression passed 37 and npm run test:migrations passed 19. The PGlite assistant journey passed with the conversion additions after retrying outside the network sandbox. It checked existing and paid bills, new one-time alerts, archive rejection and preservation of old reminders. Chromium first stopped with EBUSY on DevToolsActivePort. Startup now retries that transient error within the existing timeout. Browser retry and latest dashboard display changes require revalidation.

See [HANDOFF.md](../../HANDOFF.md) for all requirements, affected paths and commands.
