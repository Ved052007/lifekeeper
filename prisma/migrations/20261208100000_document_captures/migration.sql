CREATE TABLE public.document_captures (
  id TEXT PRIMARY KEY,
  "organizationId" TEXT NOT NULL,
  "targetId" TEXT NOT NULL,
  "documentId" TEXT,
  mode TEXT NOT NULL CHECK (mode IN ('inbox', 'vault')),
  "objectKey" TEXT UNIQUE,
  backend TEXT CHECK (backend IN ('local', 'supabase')),
  "sourceHash" TEXT,
  state TEXT NOT NULL CHECK (state IN ('STORING', 'CLEANING', 'QUEUED', 'DELIVERED', 'RUNNING', 'DONE', 'FAILED')),
  "dueAt" TIMESTAMP(3) NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  "leaseToken" TEXT,
  text TEXT,
  "textHash" TEXT,
  evidence JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY ("organizationId", "documentId") REFERENCES public.documents("organizationId", id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CHECK (("objectKey" IS NULL) = (backend IS NULL)),
  CHECK (("documentId" IS NULL) = (state IN ('STORING', 'CLEANING'))),
  CHECK ("documentId" IS NULL OR "documentId" = "targetId")
);

CREATE INDEX "document_captures_state_dueAt_idx" ON public.document_captures (state, "dueAt");
CREATE INDEX "document_captures_organizationId_targetId_idx" ON public.document_captures ("organizationId", "targetId");
CREATE INDEX "document_captures_organizationId_documentId_idx" ON public.document_captures ("organizationId", "documentId");

ALTER TABLE public.document_captures ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.document_captures FROM PUBLIC;
DO $$
DECLARE
  role_name TEXT;
BEGIN
  FOREACH role_name IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = role_name) THEN
      EXECUTE format('REVOKE ALL ON TABLE public.document_captures FROM %I', role_name);
    END IF;
  END LOOP;
END $$;
