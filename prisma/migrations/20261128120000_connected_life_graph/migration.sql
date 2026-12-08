-- CreateEnum
CREATE TYPE "LifeGraphKind" AS ENUM ('DOCUMENT', 'ASSET', 'EXPENSE', 'SUBSCRIPTION', 'REMINDER', 'PERSON', 'EVENT', 'EVIDENCE_COLLECTION');

-- CreateEnum
CREATE TYPE "LifeRelationType" AS ENUM ('PURCHASE_DOCUMENT', 'INSURANCE_POLICY', 'SERVICE_HISTORY', 'EXPENSE_FOR', 'RENEWAL_REMINDER', 'ASSOCIATED_PERSON', 'EVENT_RECORD', 'SUPPORTING_EVIDENCE', 'RELATED');

-- CreateTable
CREATE TABLE "life_graph_nodes" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "kind" "LifeGraphKind" NOT NULL,
    "documentId" TEXT,
    "assetId" TEXT,
    "billId" TEXT,
    "subscriptionId" TEXT,
    "reminderId" TEXT,
    "label" VARCHAR(160),

    CONSTRAINT "life_graph_nodes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "life_graph_edges" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "fromId" TEXT NOT NULL,
    "toId" TEXT NOT NULL,
    "type" "LifeRelationType" NOT NULL,
    "removedAt" TIMESTAMP(3),

    CONSTRAINT "life_graph_edges_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "life_graph_nodes_organizationId_kind_label_idx" ON "life_graph_nodes"("organizationId", "kind", "label");

-- CreateIndex
CREATE UNIQUE INDEX "life_graph_nodes_organizationId_id_key" ON "life_graph_nodes"("organizationId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "life_graph_nodes_organizationId_documentId_key" ON "life_graph_nodes"("organizationId", "documentId");

-- CreateIndex
CREATE UNIQUE INDEX "life_graph_nodes_organizationId_assetId_key" ON "life_graph_nodes"("organizationId", "assetId");

-- CreateIndex
CREATE UNIQUE INDEX "life_graph_nodes_organizationId_billId_key" ON "life_graph_nodes"("organizationId", "billId");

-- CreateIndex
CREATE UNIQUE INDEX "life_graph_nodes_organizationId_subscriptionId_key" ON "life_graph_nodes"("organizationId", "subscriptionId");

-- CreateIndex
CREATE UNIQUE INDEX "life_graph_nodes_organizationId_reminderId_key" ON "life_graph_nodes"("organizationId", "reminderId");

-- CreateIndex
CREATE INDEX "life_graph_edges_organizationId_fromId_removedAt_id_idx" ON "life_graph_edges"("organizationId", "fromId", "removedAt", "id");

-- CreateIndex
CREATE INDEX "life_graph_edges_organizationId_toId_removedAt_id_idx" ON "life_graph_edges"("organizationId", "toId", "removedAt", "id");

-- CreateIndex
CREATE UNIQUE INDEX "life_graph_edges_organizationId_fromId_toId_key" ON "life_graph_edges"("organizationId", "fromId", "toId");

-- CreateIndex
CREATE UNIQUE INDEX "documents_organizationId_id_key" ON "documents"("organizationId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "personal_subscriptions_organizationId_id_key" ON "personal_subscriptions"("organizationId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "personal_bills_organizationId_id_key" ON "personal_bills"("organizationId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "life_reminders_organizationId_id_key" ON "life_reminders"("organizationId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "life_assets_organizationId_id_key" ON "life_assets"("organizationId", "id");

-- AddForeignKey
ALTER TABLE "life_graph_nodes" ADD CONSTRAINT "life_graph_nodes_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "life_graph_nodes" ADD CONSTRAINT "life_graph_nodes_organizationId_documentId_fkey" FOREIGN KEY ("organizationId", "documentId") REFERENCES "documents"("organizationId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "life_graph_nodes" ADD CONSTRAINT "life_graph_nodes_organizationId_assetId_fkey" FOREIGN KEY ("organizationId", "assetId") REFERENCES "life_assets"("organizationId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "life_graph_nodes" ADD CONSTRAINT "life_graph_nodes_organizationId_billId_fkey" FOREIGN KEY ("organizationId", "billId") REFERENCES "personal_bills"("organizationId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "life_graph_nodes" ADD CONSTRAINT "life_graph_nodes_organizationId_subscriptionId_fkey" FOREIGN KEY ("organizationId", "subscriptionId") REFERENCES "personal_subscriptions"("organizationId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "life_graph_nodes" ADD CONSTRAINT "life_graph_nodes_organizationId_reminderId_fkey" FOREIGN KEY ("organizationId", "reminderId") REFERENCES "life_reminders"("organizationId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "life_graph_edges" ADD CONSTRAINT "life_graph_edges_organizationId_fromId_fkey" FOREIGN KEY ("organizationId", "fromId") REFERENCES "life_graph_nodes"("organizationId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "life_graph_edges" ADD CONSTRAINT "life_graph_edges_organizationId_toId_fkey" FOREIGN KEY ("organizationId", "toId") REFERENCES "life_graph_nodes"("organizationId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "life_graph_nodes" ADD CONSTRAINT "life_graph_nodes_typed_endpoint" CHECK (
    num_nonnulls("documentId", "assetId", "billId", "subscriptionId", "reminderId", "label") = 1
    AND CASE "kind"
        WHEN 'DOCUMENT' THEN "documentId" IS NOT NULL
        WHEN 'ASSET' THEN "assetId" IS NOT NULL
        WHEN 'EXPENSE' THEN "billId" IS NOT NULL
        WHEN 'SUBSCRIPTION' THEN "subscriptionId" IS NOT NULL
        WHEN 'REMINDER' THEN "reminderId" IS NOT NULL
        ELSE "label" IS NOT NULL AND length(btrim("label")) > 0
    END
);

ALTER TABLE "life_graph_edges" ADD CONSTRAINT "life_graph_edges_ordered_endpoints" CHECK (
    "fromId" COLLATE "C" < "toId" COLLATE "C"
);

REVOKE ALL ON TABLE public.life_graph_nodes, public.life_graph_edges FROM anon, authenticated;
ALTER TABLE public.life_graph_nodes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.life_graph_edges ENABLE ROW LEVEL SECURITY;
