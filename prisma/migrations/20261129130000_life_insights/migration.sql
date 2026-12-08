CREATE TYPE "LifeInsightStatus" AS ENUM ('OPEN', 'ACKNOWLEDGED', 'SNOOZED', 'DISMISSED', 'RESOLVED');

CREATE TABLE "life_insights" (
    "organizationId" TEXT NOT NULL,
    "id" TEXT NOT NULL,
    "status" "LifeInsightStatus" NOT NULL DEFAULT 'OPEN',
    "revision" INTEGER NOT NULL DEFAULT 0,
    "snoozedUntil" TIMESTAMP(3),
    "detectedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "life_insights_pkey" PRIMARY KEY ("organizationId", "id"),
    CONSTRAINT "life_insights_organizationId_fkey" FOREIGN KEY ("organizationId")
        REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "life_insights_snooze_consistency" CHECK (("status" = 'SNOOZED') = ("snoozedUntil" IS NOT NULL)),
    CONSTRAINT "life_insights_nonnegative_revision" CHECK ("revision" >= 0)
);

REVOKE ALL ON TABLE public.life_insights FROM anon, authenticated;
ALTER TABLE public.life_insights ENABLE ROW LEVEL SECURITY;
