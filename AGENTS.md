<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Lifekeeper engineering

- At session start and after context compaction, check staged and unstaged Git changes and read `docs/engineering/MASTER_PLAN.md`, `docs/engineering/EXECUTION_STATE.md`, and the supporting engineering records.
- Work only on the authorized loop. Inspect, plan, implement, test, review the actual diff, fix and reverify, then record the evidence and checkpoint the scoped changes. Wait for authorization before starting the next major loop.
- Verify files, interfaces, installed versions, configuration, schema, and behavior from the repository before relying on them. Use version-matched official documentation when needed.
- Report the commands and observed outcomes. Distinguish live verification, isolated tests, source inspection, failed checks, and unavailable checks. Mark unsupported claims UNVERIFIED and never hide failures.
- Keep the engineering records current. Protect existing user changes and data, use synthetic fixtures, and keep secrets and personal information out of logs, artifacts, and commits.
- Apply the master plan's acceptance criteria and completion gate. A source implementation alone is insufficient evidence that a workflow works end to end.
