CREATE TABLE public.assistant_write_intents (
  id TEXT PRIMARY KEY,
  "organizationId" TEXT NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE ON UPDATE CASCADE,
  "actorId" TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE ON UPDATE CASCADE,
  operation TEXT NOT NULL CHECK (operation IN ('create_reminder', 'update_record')),
  payload JSONB NOT NULL,
  revisions JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "consumedAt" TIMESTAMP(3),
  "revokedAt" TIMESTAMP(3),
  result JSONB,
  CHECK ("expiresAt" > "createdAt"),
  CHECK ("consumedAt" IS NULL OR "revokedAt" IS NULL)
);

CREATE INDEX "assistant_write_intents_organizationId_actorId_expiresAt_idx"
  ON public.assistant_write_intents ("organizationId", "actorId", "expiresAt");
CREATE INDEX "assistant_write_intents_actorId_idx" ON public.assistant_write_intents ("actorId");

ALTER TABLE public.assistant_write_intents ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.assistant_write_intents FROM PUBLIC;
DO $$
DECLARE
  role_name TEXT;
BEGIN
  FOREACH role_name IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = role_name) THEN
      EXECUTE format('REVOKE ALL ON TABLE public.assistant_write_intents FROM %I', role_name);
    END IF;
  END LOOP;
END $$;
