ALTER TABLE life_evidence_packs ADD COLUMN "incidentDate" date;

ALTER TABLE life_evidence_documents
  ADD COLUMN "reviewedSource" jsonb,
  ADD COLUMN "staleReason" text,
  ADD CONSTRAINT life_evidence_documents_review_check CHECK (
    "reviewedSource" IS NULL OR jsonb_typeof("reviewedSource") = 'object'
  ),
  ADD CONSTRAINT life_evidence_documents_stale_check CHECK (
    "staleReason" IS NULL OR "staleReason" IN ('source-changed', 'original-changed', 'original-unavailable', 'outside-term', 'incident-review')
  );
