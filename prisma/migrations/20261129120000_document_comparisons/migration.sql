CREATE TABLE "document_comparisons" (
    "organizationId" TEXT NOT NULL,
    "firstId" TEXT NOT NULL,
    "secondId" TEXT NOT NULL,
    "firstIsEarlier" BOOLEAN NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "document_comparisons_pkey" PRIMARY KEY ("organizationId", "firstId", "secondId"),
    CONSTRAINT "document_comparisons_ordered" CHECK ("firstId" COLLATE "C" < "secondId" COLLATE "C"),
    CONSTRAINT "document_comparisons_organizationId_firstId_fkey"
        FOREIGN KEY ("organizationId", "firstId") REFERENCES "documents"("organizationId", "id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "document_comparisons_organizationId_secondId_fkey"
        FOREIGN KEY ("organizationId", "secondId") REFERENCES "documents"("organizationId", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "document_comparisons_organizationId_secondId_createdAt_idx"
    ON "document_comparisons" ("organizationId", "secondId", "createdAt");

REVOKE ALL ON TABLE public.document_comparisons FROM anon, authenticated;
ALTER TABLE public.document_comparisons ENABLE ROW LEVEL SECURITY;
