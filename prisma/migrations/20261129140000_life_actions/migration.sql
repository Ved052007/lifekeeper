CREATE TABLE "life_actions" (
    "organizationId" TEXT NOT NULL,
    "id" TEXT NOT NULL,
    "status" "LifeInsightStatus" NOT NULL DEFAULT 'OPEN',
    "revision" INTEGER NOT NULL DEFAULT 0,
    "snoozedUntil" TIMESTAMP(3),
    CONSTRAINT "life_actions_pkey" PRIMARY KEY ("organizationId", "id"),
    CONSTRAINT "life_actions_organizationId_fkey" FOREIGN KEY ("organizationId")
        REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "life_actions_snooze_consistency" CHECK (("status" = 'SNOOZED') = ("snoozedUntil" IS NOT NULL)),
    CONSTRAINT "life_actions_nonnegative_revision" CHECK ("revision" >= 0)
);

REVOKE ALL ON TABLE public.life_actions FROM anon, authenticated;
ALTER TABLE public.life_actions ENABLE ROW LEVEL SECURITY;
