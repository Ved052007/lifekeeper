# Lifekeeper — Loop-Based Product Transformation & Verified Engineering Protocol

Act as a principal software engineer, senior product designer, AI architect, performance engineer, security engineer, and quality assurance specialist.

Transform the existing Lifekeeper application into a professionally designed, innovative, interactive, fast, secure, reliable, production-grade commercial SaaS product.

The product must not resemble an AI-generated prototype, generic CRUD application, template-based dashboard, or college project.

You have permission to substantially redesign the UI/UX, improve architecture, remove verified bad code, optimize performance, and implement the explicitly specified features.

Use the existing conversation context, but independently verify everything against the actual repository.

Do not conduct another open-ended feature brainstorming exercise. The product features have already been selected.

# PART A — MANDATORY EXECUTION PROTOCOL

## 1. Anti-Hallucination Rules

Follow these rules throughout every loop:

- Treat the actual repository, runtime behavior, database schema, configuration, and test results as the source of truth.
- Never assume a file, function, component, dependency, API, database model, environment variable, or feature exists without checking.
- Read relevant files before modifying them.
- Verify actual function signatures, imports, interfaces, and dependencies.
- Check installed package versions before using framework-specific APIs.
- Verify uncertain APIs using official documentation appropriate to the installed version.
- Do not invent implementation details, test results, performance measurements, screenshots, or research findings.
- Do not assume previous agents implemented features correctly.
- Do not claim a feature works merely because its source code exists.
- Distinguish implemented, partially implemented, verified, failed, and blocked functionality.
- Never substitute mock functionality for a real implementation without explicitly documenting it.
- Do not hide failures using disabled tests, ignored errors, excessive type assertions, or misleading fallback behavior.
- If something cannot be verified, explicitly mark it as UNVERIFIED.

Every important completion claim must be supported by observable evidence.

## 2. Persistent Project Memory

Create a lightweight engineering workspace inside the repository, such as `docs/engineering/`, containing:

- `CODEBASE_MAP.md` — verified architecture, important files, services, models, and dependencies.
- `EXECUTION_STATE.md` — current loop, completed loops, pending work, and next steps.
- `DECISIONS.md` — important architectural and design decisions with reasoning.
- `ISSUES.md` — discovered bugs, technical debt, severity, and resolution status.
- `VERIFICATION.md` — actual commands, test results, runtime checks, and verification evidence.
- `PERFORMANCE.md` — baseline and subsequent performance measurements.
- `FEATURE_MATRIX.md` — existing and newly implemented features with verification status.
- `DESIGN_DIRECTION.md` — selected design references, design principles, and component standards.

Keep these files concise, accurate, and updated after every loop.

Never record secrets, credentials, or sensitive personal data.

At the beginning of each new session or after context compression, read these files and verify the current Git state before continuing.

Do not rely exclusively on conversation memory.

## 3. Mandatory Micro-Loop for Every Implementation

Every major loop must follow this cycle:

### Step A — Inspect

- Read relevant repository files.
- Understand current behavior.
- Inspect existing implementations and dependencies.
- Verify assumptions.
- Identify affected workflows.

### Step B — Plan

- Define the exact objective.
- Identify files, services, models, and components requiring changes.
- Establish acceptance criteria.
- Identify risks and dependencies.
- Select the simplest reliable implementation.

### Step C — Implement

- Make coherent, incremental changes.
- Reuse existing functionality wherever possible.
- Avoid unnecessary dependencies and unrelated rewrites.
- Maintain security, backward compatibility, and data integrity.

### Step D — Test

Run relevant available checks:

- TypeScript.
- Linting.
- Unit tests.
- Integration tests.
- End-to-end tests.
- Database validation.
- Runtime checks.
- Browser-based testing.
- Production builds where applicable.

### Step E — Review

Inspect your own changes critically.

Check:

- Correctness.
- Regressions.
- Code quality.
- Security.
- Performance.
- Accessibility.
- Integration with existing functionality.

Review the actual Git diff, not merely your recollection of the implementation.

### Step F — Fix

If problems are discovered:

- Investigate their root cause.
- Implement the appropriate correction.
- Run affected tests again.
- Repeat the review cycle.

### Step G — Record & Checkpoint

Update persistent project memory with:

- Changes made.
- Files affected.
- Tests executed.
- Actual results.
- Outstanding issues.
- Decisions and reasoning.
- Next steps.

Create a safe Git checkpoint where appropriate and authorized.

Never overwrite existing user changes, commit secrets, or perform destructive Git operations.

## 4. Loop Completion Gate

A loop may be marked PASSED only when:

- Its implementation objectives are satisfied.
- Acceptance criteria are verified.
- Relevant automated and runtime checks pass.
- No unresolved critical regression exists.
- Required documentation is updated.
- The implementation integrates correctly with existing functionality.

Use the following status labels:

- NOT STARTED
- IN PROGRESS
- IMPLEMENTED BUT UNVERIFIED
- FAILED
- BLOCKED
- PASSED

Do not begin a dependent loop until its prerequisites have passed.

Independent work may continue if a particular loop is externally blocked, provided the dependency and limitations are documented.

If the same issue persists after three meaningful correction attempts, reassess the underlying approach instead of repeating unsuccessful patches indefinitely.

Do not enter infinite debugging or optimization cycles.

If execution limits are approaching, finish the current coherent unit of work, update execution state, and identify the exact next step.

# PART B — MAJOR IMPLEMENTATION LOOPS

## LOOP 0 — Complete Codebase Audit & Baseline

Inspect the entire application.

Cover:

- Frontend and backend architecture.
- Database models and migrations.
- APIs.
- Authentication and authorization.
- File storage.
- AI integrations.
- Document processing and RAG.
- Background jobs.
- State management.
- Dependencies.
- Environment configuration.
- Existing tests.
- Deployment configuration.

Run the actual application where possible.

Create a verified inventory of existing features, incomplete features, broken workflows, architectural problems, dead code candidates, and performance bottlenecks.

Record baseline:

- Page load and navigation performance.
- API latency.
- Bundle sizes.
- Database performance where measurable.
- AI and document processing latency.
- Existing test results.
- Existing visual quality and screenshots.

Create persistent engineering documentation and establish a safe Git checkpoint.

**Acceptance criteria:** A verified codebase map, feature matrix, prioritized issue inventory, baseline measurements, and execution state exist. Any unavailable verification is explicitly documented.

## LOOP 1 — Critical Debugging & Stabilization

Resolve critical existing problems before introducing substantial new functionality.

Investigate:

- Runtime errors.
- Broken routes, buttons, forms, and workflows.
- Authentication failures.
- Incorrect data persistence.
- API errors.
- Hydration problems.
- Failed network requests.
- Race conditions.
- Memory leaks.
- Asynchronous failures.
- Architectural conflicts.
- Incomplete implementations.
- Data integrity and security issues.

Prioritize P0 critical issues, followed by P1 major issues.

Fix root causes rather than symptoms.

Do not redesign unrelated components during debugging unless necessary.

**Acceptance criteria:** Core workflows operate reliably, critical issues are resolved or explicitly blocked, and significant fixes have regression tests.

## LOOP 2 — Professional Design Research & Design System

Research actual production interfaces using available browser tools.

Study relevant references from:

- Linear.
- Raycast.
- Notion.
- Stripe.
- Apple.
- Figma.
- Vercel.
- Arc.
- Mobbin.
- Refero.
- Awwwards.
- Dribbble.
- Pinterest.
- Behance.
- Figma Community.

Prioritize real commercial applications over decorative design concepts.

Evaluate at least three suitable design directions.

Select the strongest direction based on Lifekeeper's purpose, sensitive information, information density, usability, and extensibility.

Establish an original design system covering:

- Colors and semantic states.
- Typography.
- Spacing.
- Grid and layout.
- Surface hierarchy.
- Borders and elevation.
- Iconography.
- Forms and tables.
- Navigation.
- Component variants.
- Interaction states.
- Motion.
- Accessibility.
- Responsive behavior.
- Light and dark themes where supported.

Avoid copying proprietary branding or unlicensed assets.

Explicitly eliminate generic AI-generated aesthetics:

- Excessive rounded cards.
- Nested containers.
- Unnecessary gradients.
- Glassmorphism.
- Generic purple-blue palettes.
- Oversized headings.
- Excessive whitespace.
- Meaningless statistics.
- Decorative badges.
- Repetitive dashboard layouts.
- Generic welcome messages.
- Unnecessary animations.

**Acceptance criteria:** A coherent, distinctive design direction and reusable design system are implemented and documented. Research references are genuine and traceable.

## LOOP 3 — Complete UI/UX Redesign & Interactivity

Apply the selected design direction across the existing application.

Redesign:

- Dashboard.
- Sidebar and navigation.
- Headers.
- Document management.
- Document previews.
- Personal records.
- Assets.
- Finances.
- Reminders.
- Calendar and timelines.
- Search.
- AI assistant.
- Settings.
- Authentication.
- Onboarding.
- Forms, tables, menus, modals, and detail pages.

Adapt the scope to verified existing features.

Introduce meaningful interactivity where appropriate:

- Contextual side panels.
- Inline editing.
- Command palettes.
- Keyboard shortcuts.
- Drag-and-drop.
- Contextual quick actions.
- Expandable sections.
- Interactive timelines.
- Document previews.
- Intelligent search.
- Immediate feedback.
- Progressive disclosure.
- Purposeful micro-interactions.

Reduce unnecessary navigation, clicks, repetitive manual entry, and visual clutter.

Use content-driven layouts rather than placing every element inside a card.

Ensure excellent desktop, tablet, and mobile behavior.

Support accessible keyboard navigation, focus management, screen readers, and reduced-motion preferences.

Run the application and inspect actual screenshots.

Iterate on each major screen:

Inspect → Critique → Redesign → Render → Test → Refine.

Do not stop after the first design implementation.

**Acceptance criteria:** Existing screens have a cohesive, production-quality visual identity, meaningful interactivity, verified responsive behavior, and preserved functionality.

## LOOP 4 — Architecture Refactoring & Bad Code Removal

Review the entire codebase for engineering quality.

Remove verified:

- Dead code.
- Unused files.
- Obsolete components.
- Redundant dependencies.
- Duplicate logic.
- Irrelevant legacy implementations.
- Abandoned experiments.
- Temporary workarounds.
- Unnecessary abstractions.

Verify references, dynamic imports, configuration, and runtime usage before deletion.

Improve:

- Modularity.
- Separation of concerns.
- Type safety.
- Naming.
- API consistency.
- Reusable components.
- Validation logic.
- Error handling.
- Database integrity.
- Observability.

Establish or extend shared services required for upcoming features:

- Structured extraction.
- Source attribution.
- Entity relationships.
- Document versioning.
- Insight detection.
- Action management.
- Background processing.

Reuse existing infrastructure.

Avoid unnecessary microservices, graph databases, frameworks, and multi-agent architectures.

**Acceptance criteria:** Removed code is demonstrably unused, existing functionality is preserved, architecture is documented, and shared services are suitable for subsequent features.

## LOOP 5 — Universal Smart Inbox

Build a unified information capture and review workspace.

Support existing compatible document formats, including PDFs, screenshots, receipts, invoices, policies, agreements, and notes.

Implement:

- Document classification.
- Structured information extraction.
- Summaries.
- Important date and amount detection.
- Potential duplicate detection.
- Category suggestions.
- Relevant record suggestions.
- Reminder and expense suggestions.
- Suggested relationships.
- Source attribution.
- Uncertainty indicators.

Create a professional split-panel interface displaying the original document, extracted information, supporting evidence, and proposed actions.

Allow users to review, edit, accept, or reject suggestions.

Reuse existing document ingestion, AI, storage, and background job infrastructure.

Never invent missing information.

Use asynchronous processing, visible progress, idempotency, retries, and duplicate prevention.

**Acceptance test:** Upload a synthetic purchase invoice, extract supported fields, review suggestions, create an asset and expense, link the document, and create an appropriate warranty reminder when warranty information exists.

Verify persistence and authorization.

## LOOP 6 — Connected Life Graph

Create a validated relationship layer connecting:

- Documents.
- Assets.
- People.
- Expenses.
- Subscriptions.
- Policies.
- Reminders.
- Events.
- Evidence collections.

Use explicit relationship types, ownership validation, database integrity, and appropriate indexes.

Provide interactive contextual relationship views on relevant detail pages.

Users should be able to inspect, navigate, confirm, modify, and remove relationships.

Explain why AI-generated relationships were suggested.

Require confirmation for uncertain relationships.

Do not introduce a separate graph database without demonstrated necessity.

Avoid expensive global graph visualizations that provide little practical value.

**Acceptance test:** Connect a vehicle with its purchase invoice, insurance policy, service history, expenses, and renewal reminders. Verify navigation, persistence, relationship removal, and user isolation.

## LOOP 7 — Change Impact Intelligence

Build intelligent document comparison and version analysis.

Support relevant document types:

- Insurance policies.
- Rental agreements.
- Employment agreements.
- Bills.
- Subscription agreements.
- Warranty documents.

Detect meaningful changes involving:

- Prices and premiums.
- Dates.
- Benefits.
- Coverage limits.
- Exclusions.
- Fees.
- Penalties.
- Cancellation conditions.
- Addresses.
- Obligations.

Create:

- Side-by-side previews.
- Highlighted differences.
- Structured comparison tables.
- Important change summaries.
- Supporting excerpts and page references.
- Suggested actions.

Distinguish confirmed differences from AI-generated interpretations.

Use deterministic comparison wherever sufficient.

Require confirmation before updating related records.

Preserve document history.

**Acceptance test:** Compare synthetic old and renewed insurance policies containing known changes. Verify that genuine differences are detected, unchanged fields are not falsely flagged, evidence is accurate, and existing records are not silently overwritten.

## LOOP 8 — Hidden Opportunity & Risk Detector

Build proactive intelligence that identifies overlooked opportunities and obligations.

Detect:

- Expiring warranties.
- Subscription cancellation windows.
- Recurring expense increases.
- Potential duplicate charges.
- Potential overlapping benefits.
- Missing supporting documents.
- Conflicting information.
- Upcoming deadline clusters.
- Expiring documents connected to future events.
- Unresolved obligations.

Every insight must include:

- What was detected.
- Supporting evidence.
- Why it matters.
- Relevant dates and amounts.
- Uncertainty.
- Recommended actions.

Allow users to investigate, acknowledge, dismiss, snooze, and resolve insights.

Use deterministic rules for structured information.

Use AI selectively for semantic reasoning.

Trigger analysis when relevant records change or through appropriate background jobs.

Prevent duplicate insights, excessive notifications, and unnecessary model calls.

Never represent speculative findings as confirmed facts.

**Acceptance test:** Seed synthetic records containing known recurring expense increases, expiry dates, conflicting information, and duplicate candidates. Verify detection accuracy, evidence, deduplication, and appropriate handling of false positives.

## LOOP 9 — Intelligent Action Center

Create the primary daily-use workspace.

Unify:

- Urgent actions.
- Upcoming deadlines.
- Opportunities.
- Missing documents.
- Changes awaiting review.
- Event preparation blockers.
- Conflicting information.
- Pending AI suggestions.
- Renewals.
- Unresolved obligations.

Provide appropriate views such as Today, Upcoming, Opportunities, Needs Review, and Resolved.

Prioritize items using transparent factors rather than arbitrary AI-generated scores.

Every action must explain:

- What happened.
- Why it matters.
- What the user should do.
- Supporting evidence.

Support completion, snoozing, dismissal, investigation, reminder creation, and conflict resolution.

Provide undo where safe and appropriate.

Integrate a concise weekly life briefing.

Build a sophisticated, information-dense interface inspired by production productivity applications.

**Acceptance test:** Generate actions from several existing features, resolve an action, verify dependent state changes, and confirm that duplicate actions are prevented.

## LOOP 10 — Life Readiness Simulator

Build Lifekeeper's flagship event preparation workspace.

Initially support:

- International travel.
- Moving residence.
- Major purchases.
- Vehicle ownership and renewals.
- Insurance and warranty claims.
- Custom events.

Allow users to provide event details and target dates.

Analyze authorized records and generate:

- Relevant preparation requirements.
- Available documents.
- Missing information.
- Deadlines.
- Dependencies.
- Potential conflicts.
- Supported cost estimates.
- Prioritized actions.
- Readiness progress.

Create an interactive workspace with adjustable target dates, preparation timelines, completion tracking, linked documents, and expandable explanations.

Allow users to simulate changing target dates.

Recalculate relevant preparation tasks when source information changes.

Distinguish verified requirements from suggestions.

Do not present unverified legal, immigration, medical, or regulatory requirements as facts.

Readiness represents preparation progress, not guaranteed eligibility or approval.

**Acceptance test:** Create a synthetic travel event, connect relevant documents, detect a recorded expiration conflict, change the target date, and verify correct recalculation of affected preparation tasks.

## LOOP 11 — Claim & Evidence Pack Generator

Create guided evidence workspaces supporting:

- Warranty claims.
- Insurance claims.
- Purchase and refund disputes.
- Rental documentation.
- Custom evidence collections.

Allow users to select relevant assets, policies, transactions, or issues.

Suggest related:

- Receipts.
- Invoices.
- Policies.
- Warranties.
- Photographs.
- Stored correspondence.
- Payment records.
- Supporting excerpts.

Generate:

- Case overview.
- Timeline.
- Evidence checklist.
- Missing documents.
- Editable communication drafts.
- Notes.
- Progress tracking.

Allow users to review and export selected evidence.

Implement document selection and redaction controls.

Verify that redacted exports do not expose underlying hidden text or metadata.

Preserve original documents.

Distinguish original evidence from generated summaries.

Never fabricate incidents, guarantee reimbursement, or automatically submit claims.

**Acceptance test:** Assemble a synthetic warranty claim, select supporting documents, redact sensitive information, and verify the exported evidence package.

## LOOP 12 — Complete Cross-Feature Integration

Make existing and newly implemented features operate as one cohesive system.

Verify that:

- Smart Inbox creates appropriate record suggestions.
- Connected Life Graph links relevant entities.
- Change Intelligence detects newer document versions.
- Opportunity Detector generates supported insights.
- Action Center presents appropriate actions.
- Readiness Simulator reacts to relevant record updates.
- Evidence workspaces can retrieve authorized supporting information.
- Reminders remain synchronized with source records.
- Global search includes relevant new capabilities.

Establish reliable sources of truth.

Avoid duplicated records and conflicting application state.

Use transactions, constraints, idempotent processing, and correct cache invalidation.

Handle edits, deletion, rejected suggestions, failed jobs, and concurrent changes safely.

**Acceptance test:** Upload a synthetic renewed vehicle insurance policy and verify the complete supported workflow from ingestion through relationship detection, comparison, insight generation, action review, and dependent updates.

## LOOP 13 — Deep Performance Optimization

Profile the application and identify measured bottlenecks.

Optimize frontend:

- Initial loading.
- Navigation.
- React re-renders.
- Expensive state updates.
- Bundle sizes.
- Hydration.
- Imports.
- Fonts and images.
- Redundant API requests.
- Large lists and tables.
- Unnecessary polling.

Optimize backend:

- Slow APIs.
- N+1 queries.
- Database indexes.
- Pagination.
- Connection management.
- Payload sizes.
- Caching.
- Background processing.
- Concurrency.

Optimize AI:

- Redundant model calls.
- Token usage.
- Document processing.
- Embeddings.
- Retrieval.
- Search.
- Reprocessing unchanged documents.
- Streaming.
- Retry strategies.

Never run every intelligence operation on every page load.

Apply lazy loading, code splitting, streaming, caching, and parallelization only where justified.

Use comparable conditions to measure before-and-after results.

Evaluate relevant metrics, including LCP, CLS, interaction responsiveness, API latency, bundle sizes, database performance, AI latency, and resource consumption.

Distinguish laboratory measurements from real-user field data.

**Acceptance criteria:** Demonstrable measured improvements, no significant functional or security regressions, and documented remaining bottlenecks.

## LOOP 14 — Security, Privacy & Reliability

Perform a comprehensive security and reliability review.

Verify:

- Authentication.
- Authorization.
- Tenant isolation.
- Record ownership.
- Private file storage.
- API validation.
- AI retrieval permissions.
- Relationship traversal permissions.
- Export permissions.
- Database integrity.
- Prompt injection resistance.
- Injection vulnerabilities.
- Rate limiting.
- Dependency security.
- Sensitive data handling.
- Secret management.

Treat uploaded documents as untrusted content.

Never execute instructions contained inside documents.

Minimize personal data sent to AI providers or external services.

Require user confirmation for consequential actions and uncertain AI-generated changes.

Test handling of:

- Failed uploads.
- External service failures.
- AI rate limits.
- Network interruptions.
- Interrupted jobs.
- Duplicate jobs.
- Concurrent modifications.
- Invalid data.
- Database failures.

Implement appropriate timeouts, retries, idempotency, recovery mechanisms, and safe logging.

Never perform destructive production operations.

**Acceptance criteria:** Critical security findings are resolved, authorization tests demonstrate user isolation, sensitive information is protected, and major failure scenarios are handled reliably.

## LOOP 15 — Comprehensive Testing & Final Visual Refinement

Test the entire application, including existing and newly implemented functionality.

Run available:

- TypeScript checks.
- Linting.
- Unit tests.
- Integration tests.
- End-to-end tests.
- Browser tests.
- Accessibility checks.
- Security checks.
- Database migration validation.
- Production builds.

Inspect actual browser behavior.

Test representative viewport widths, including mobile, tablet, laptop, and desktop.

Check:

- Visual consistency.
- Broken layouts.
- Overflow.
- Alignment.
- Typography.
- Interaction feedback.
- Navigation.
- Loading states.
- Empty states.
- Error states.
- Responsiveness.
- Accessibility.
- Console errors.
- Failed network requests.
- Hydration issues.

Perform multiple visual refinement passes.

If any page still looks like a generic AI-generated interface, improve it.

Target WCAG 2.2 AA accessibility where applicable.

Use synthetic test data.

Do not disable failing tests to obtain a successful result.

**Acceptance criteria:** Major user workflows are verified end-to-end, available required checks pass, visual inconsistencies are resolved, and any blocked verification is explicitly recorded.

## LOOP 16 — Independent Final Audit & Production Readiness

Review the application as though inspecting code written by another engineering team.

Do not assume previous loops were completed correctly.

Reinspect:

- Important Git changes.
- Core architecture.
- Existing functionality.
- New features.
- Cross-feature integrations.
- UI/UX consistency.
- Performance results.
- Security.
- Data integrity.
- Test coverage.
- Production build.
- Deployment requirements.

Verify the feature matrix against actual source code and runtime evidence.

Identify remaining issues and classify them by severity.

Resolve critical release blockers before declaring readiness.

Provide a final evidence-based report containing:

- Features implemented and verified.
- Existing bugs resolved.
- UI/UX improvements.
- Design references used.
- Before-and-after screenshots where available.
- Interactivity improvements.
- Bad code and dependencies removed.
- Architectural changes.
- Database migrations.
- Actual performance measurements.
- Security improvements.
- Test commands and results.
- Remaining limitations.
- Unverified functionality.
- Deployment requirements.
- Final production-readiness assessment.

Do not invent ratings or declare the application production-ready if critical requirements remain unverified.

# PART C — GLOBAL ENGINEERING PRINCIPLES

Apply these principles throughout every loop:

- User value over feature count.
- Production-grade design over generic AI aesthetics.
- Original design over copied templates.
- Meaningful interactivity over unnecessary animation.
- Complete functionality over visual demonstrations.
- Simplicity over overengineering.
- Root-cause fixes over temporary workarounds.
- Measured performance over assumed optimization.
- Deterministic logic over unnecessary AI usage.
- Privacy and security over convenience.
- Actual evidence over completion claims.

Preserve meaningful existing functionality and user data.

Do not unnecessarily rebuild working systems.

Do not introduce features beyond the specified scope unless required to complete an existing requirement.

# PART D — EXECUTION CONTROL

Start with LOOP 0 only.

Complete its inspection, documentation, verification, and checkpoint requirements.

At the end of each major loop, provide:

1. Loop number and status.
2. Objectives completed.
3. Files changed.
4. Important decisions.
5. Tests and commands actually executed.
6. Actual verification results.
7. Remaining issues or blockers.
8. Exact next loop.

Do not mark a loop as PASSED without supporting evidence.

Do not begin implementing unrelated future loops prematurely.

If a loop fails, correct the problems and reverify it before continuing dependent work.

Wait for the instruction to continue to the next major loop.

When instructed to continue, first read persistent engineering documentation, inspect the current repository state, and verify the previous loop's completion status.

Work autonomously within the authorized loop. Do not stop after planning or auditing when that loop requires actual implementation.

The ultimate objective is a genuinely useful, differentiated, intelligent, interactive, fast, secure, maintainable, and professionally designed commercial product that real people would want to use.

Begin LOOP 0 now.Before beginning Loop 0, preserve the complete master specification in `docs/engineering/MASTER_PLAN.md`.

Create or safely extend the root `AGENTS.md` file with concise execution rules, anti-hallucination requirements, verification standards, and instructions to consult the master plan and execution state.

Do not overwrite existing project-specific instructions.

Execute Loop 0 only. Verify its acceptance criteria, update persistent project documentation, and stop after providing the completion report.
