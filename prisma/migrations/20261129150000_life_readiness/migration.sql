CREATE TYPE "LifeReadinessKind" AS ENUM ('TRAVEL', 'MOVE', 'PURCHASE', 'VEHICLE', 'CLAIM', 'CUSTOM');

CREATE UNIQUE INDEX "life_graph_nodes_organizationId_id_kind_key" ON "life_graph_nodes" ("organizationId", "id", "kind");

CREATE TABLE "life_readiness_plans" (
    "organizationId" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "eventKind" "LifeGraphKind" NOT NULL DEFAULT 'EVENT',
    "kind" "LifeReadinessKind" NOT NULL,
    "targetDate" DATE NOT NULL,
    "details" VARCHAR(1200) NOT NULL DEFAULT '',
    "completed" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "reviewFingerprint" VARCHAR(64),
    "revision" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "life_readiness_plans_pkey" PRIMARY KEY ("organizationId", "eventId"),
    CONSTRAINT "life_readiness_plans_event_only" CHECK ("eventKind" = 'EVENT'),
    CONSTRAINT "life_readiness_plans_nonnegative_revision" CHECK ("revision" >= 0),
    CONSTRAINT "life_readiness_plans_completed_keys" CHECK ("completed" <@ ARRAY['review','arrangements']::TEXT[]),
    CONSTRAINT "life_readiness_plans_review_fingerprint" CHECK ("reviewFingerprint" IS NULL OR "reviewFingerprint" ~ '^[0-9a-f]{64}$'),
    CONSTRAINT "life_readiness_plans_organizationId_eventId_eventKind_fkey"
        FOREIGN KEY ("organizationId", "eventId", "eventKind") REFERENCES "life_graph_nodes"("organizationId", "id", "kind")
            ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "life_readiness_plans_organizationId_eventId_eventKind_key"
    ON "life_readiness_plans" ("organizationId", "eventId", "eventKind");

REVOKE ALL ON TABLE public.life_readiness_plans FROM anon, authenticated;
ALTER TABLE public.life_readiness_plans ENABLE ROW LEVEL SECURITY;
