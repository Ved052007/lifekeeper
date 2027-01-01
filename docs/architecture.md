# How Lifekeeper processes a document

A policy renewal passes through three separate operations. The application stores the original file, extracts candidate facts, then lets a person decide what to save. A correction to a document leaves existing reminders unchanged until someone explicitly edits them.

```mermaid
flowchart TD
    Browser[Next.js workspace] --> API[Route handlers]
    API --> Auth[Clerk and workspace membership]
    API --> Files[Private file storage]
    API --> DB[(PostgreSQL)]
    API --> Queue[Inngest]
    Queue --> Capture[Text extraction and OCR]
    Capture --> DB
    API --> Search[Assistant retrieval]
    Search --> DB
    Search --> Review[Source excerpts and proposed actions]
    Review -->|User confirmation| API
```

## Capture and recovery

The [upload handler](../src/app/api/v1/documents/upload/route.ts) receives the file. Smart Inbox uses the workspace and file content to identify repeat uploads. Storage holds the original bytes. PostgreSQL holds metadata and the processing state.

The [Inbox worker](../src/lib/inngest/functions/process-inbox.ts) checks the workspace and processing run before persisting results. The [file processor](../src/lib/file-processing/README.md) chooses a parser for the input type. Scanned documents can require OCR. Failed or interrupted jobs can be retried, and the [reconciliation worker](../src/lib/inngest/functions/reconcile-captures.ts) handles abandoned captures.

## Finding the right evidence

A question such as “When does my policy expire?” can match an original policy and a renewal. The [retrieval code](../src/lib/ai/assistant/retrieval.ts) searches within the workspace using text, identifiers and optional vector matches. [Passage selection](../src/lib/ai/assistant/passage-selection.ts) narrows the result to text the reader can check. Overlapping terms and unclear dates still require review.

The [offline evaluation](testing/retrieval.md) compares ranking strategies on synthetic documents. Reranking improved recall on one holdout set but took longer and left citation coverage unchanged. The evaluation measures retrieval and literal support. It does not establish the accuracy of generated answers.

## Confirming a change

The [assistant](../src/lib/ai/assistant/orchestrator.ts) can propose a reminder. The [confirmation handler](../src/lib/ai/assistant/write-intents.ts) checks the actor, workspace and proposal state before writing. The [document conversion service](../src/lib/records/convert-document.ts) links approved records to their source. The [reminder worker](../src/lib/inngest/functions/process-reminders.ts) processes scheduled notifications separately.

## Access and storage

- [Request routing](../src/proxy.ts) and [server authentication](../src/lib/auth.ts) establish the caller. Server operations must check current workspace access even if profile attributes are cached.
- The [Prisma schema](../prisma/schema.prisma) describes the records and relationships. The [migration history](../prisma/migrations) includes database policies and indexes.
- [Browser tests](testing/browser.md) exercise workspace isolation, review permissions and source integrity. See [verification limits](testing/verification.md) for the checks that still require hosted services.

## Interface

The [workspace shell](../src/components/layout/lifekeeper-shell.tsx) provides navigation, search and upload. Shared components live in [the UI library](../src/components/ui). [Global styles](../src/app/globals.css) and the [Tailwind configuration](../tailwind.config.ts) define typography, colors and theme overrides. The [usage guide](usage.md#workspace-map) maps screens to routes.
