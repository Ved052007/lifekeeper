<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Lifekeeper engineering

- When checkpoint records disagree, use the latest verified HANDOFF.md and reconcile the other records before relying on their phase numbers.
- Work in numerical order from Phase 0 through Phase 12. Resume the earliest unfinished phase. Before advancing, record each requirement, changed files, checks, failures and remaining blockers in HANDOFF.md and EXECUTION_STATE.md. Report the phase result to the user. Only defer externally blocked checks after exhausting local work. Keep them open and revisit when available. Later test runs never advance the active phase.

- At session start and after context compaction, check staged and unstaged Git changes and read `docs/engineering/MASTER_PLAN.md`, `docs/engineering/EXECUTION_STATE.md`, and the supporting engineering records.
- Read HANDOFF.md for the active checkpoint and use the 12-phase plan (baseline Phase 0, then Phases 1–12) in docs/engineering/MASTER_PLAN.md. Continue authorized phases autonomously. Inspect, implement, test, review the actual diff, fix, reverify, record evidence and checkpoint the scoped changes.
- Verify files, interfaces, installed versions, configuration, schema, and behavior from the repository before relying on them. Use version-matched official documentation when needed.
- Report the commands and observed outcomes. Distinguish live verification, isolated tests, source inspection, failed checks, and unavailable checks. Mark unsupported claims UNVERIFIED and never hide failures.
- Keep the engineering records current. Protect existing user changes and data, use synthetic fixtures, and keep secrets and personal information out of logs, artifacts, and commits.
- Apply the master plan's acceptance criteria and completion gate. A source implementation alone is insufficient evidence that a workflow works end to end.
