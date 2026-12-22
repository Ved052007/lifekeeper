# Lifekeeper production readiness • 12-phase plan

The user supplied this scope on 22 December 2026. Phase 0 establishes the baseline. Phases 1–12 are authorized for autonomous implementation and verification. Resume from [HANDOFF.md](../../HANDOFF.md) and [execution state](EXECUTION_STATE.md). Historical verification reports, fixture names and Git history do not determine current phase numbers.

Work in numerical order from Phase 0 through Phase 12. Resume the earliest unfinished phase. Before advancing, record each requirement, changed files, checks, failures and remaining blockers in HANDOFF.md and EXECUTION_STATE.md. Report the phase result to the user. Only defer externally blocked checks after exhausting local work. Keep them open and revisit when available. Later test runs never advance the active phase.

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


## Implementation and release criteria

- Verify actual installed versions, APIs, schema and execution paths before changing them. Read relevant installed Next.js guides. Trace active interfaces from UI through backend, database, workers and external services. Check reports independently.
- Preserve user data and unrelated work. Never include credentials or personal data in outputs, logs or commits. Use synthetic fixtures and a disposable database. The configured localhost and preview share live Supabase. No paid calls, irreversible changes, destructive operations, remote pushes or deployments without explicit authorization.
- Work in manageable batches. Inspect, plan, implement, test, review the combined diff, fix, reverify and checkpoint. Complete independent work when an external dependency is blocked. No routine phase approvals are required. Keep [issues](ISSUES.md), [verification](VERIFICATION.md), [performance](PERFORMANCE.md), [feature matrix](FEATURE_MATRIX.md), [architecture](CODEBASE_MAP.md), [decisions](DECISIONS.md), [design](DESIGN_DIRECTION.md), execution state and handoff current.
- Prefer existing infrastructure and verified cleanup. Never hide failures, suppress diagnostics or disable tests to pass. Keep a prioritized register of problems, root causes, affected files, fixes, checks, outstanding risks and status.
- Preserve financial precision, currency partitions, billing eligibility and calendar semantics. Distinguish unavailable data from empty results. Label incomplete scans and stale or superseded sources. Never invent pages, scores, amounts or success.
- Preserve original text, page and version provenance across parsing, configurable chunking, indexing, retries, archival and deletion. Validate tenant scope before lookup. Combine independent dense, lexical, exact and structured retrieval where justified. Measure ranking, duplicate suppression, relevance, decomposition, date filters, conflicting versions, and failure behavior. Treat all document text as untrusted.
- Compare baseline, dense, lexical, hybrid and reranked retrieval. Include semantic, exact, multi-document, numeric, tables, scans, conflicts, missing, unanswerable, outdated, isolation and untrusted cases. Measure Recall@K, Precision@K, MRR, nDCG, citation precision and coverage, abstention, answer faithfulness, incorrect answers, P50/P95, tokens and cost where measurable. Keep independent labels and disclose any proxy or untested provider. Evaluate stronger reranking before adoption.
- Validate structured tools and bound retries, context, execution and cancellation. Require explicit approval, actor and source checks, idempotency and truthful outcomes for consequential changes. Review streaming, history, scoped follow-ups, token and cost accounting.
- Review all service contracts, caching and ownership checks, rate limits, storage and signed URL expiry, vector namespaces, sensitive logging, billing, notifications, revocation and retention. Exercise multi-user failures, outages, concurrency, orphan cleanup and recovery. Check migrations with real query plans, index rollout constraints and isolated restore evidence.
- Profile representative collections, frontend rendering, payloads and requests. Measure before optimizing. Retain identity, responsive themes, keyboard navigation, accessible status, form and error recovery across desktop, tablet and mobile. Verify references before removing code. Check environment validation, health, request tracing, job visibility, backup procedures, CI and deployment documentation.
- Run build, both TypeScript scopes, lint, unit, regression, integration, migration, browser, failure and evaluation checks. Distinguish inspection, isolated tests and live evidence. Mark unavailable results UNVERIFIED. A workflow needs end-to-end evidence to pass.
- Phase 12 requires a fresh comparison against the baseline and all phases. Update README and deployment instructions. Report an executive summary, prioritized fixes, architecture and removals, retrieval and database changes, performance, test results, unresolved limits, release decision and next priorities. Production remains blocked while critical checks lack evidence.
