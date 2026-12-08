-- ORIGINAL approvals may carry the digest of reviewed bytes. Null remains valid for
-- pre-existing selections that the application will ask the user to review again.
ALTER TABLE life_evidence_documents
  DROP CONSTRAINT life_evidence_documents_check,
  ADD CONSTRAINT life_evidence_documents_mode_check CHECK (
    jsonb_typeof(ranges) = 'array' AND CASE mode
      WHEN 'ORIGINAL' THEN
        ("sourceHash" IS NULL OR "sourceHash" ~ '^[a-f0-9]{64}$') AND ranges = '[]'::jsonb
      WHEN 'TEXT_COPY' THEN
        "sourceHash" IS NOT NULL AND "sourceHash" ~ '^[a-f0-9]{64}$'
    END
  );
