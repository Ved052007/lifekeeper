CREATE TYPE "LifeEvidenceKind" AS ENUM ('WARRANTY', 'INSURANCE', 'DISPUTE', 'RENTAL', 'CUSTOM');
CREATE TYPE "LifeEvidenceMode" AS ENUM ('ORIGINAL', 'TEXT_COPY');

CREATE TABLE life_evidence_packs (
  "organizationId" text NOT NULL,
  "collectionId" text NOT NULL,
  "collectionKind" "LifeGraphKind" NOT NULL DEFAULT 'EVIDENCE_COLLECTION',
  kind "LifeEvidenceKind" NOT NULL,
  overview text NOT NULL DEFAULT '',
  notes text NOT NULL DEFAULT '',
  draft text NOT NULL DEFAULT '',
  timeline jsonb NOT NULL DEFAULT '[]',
  reviewed boolean NOT NULL DEFAULT false,
  revision integer NOT NULL DEFAULT 0,
  "updatedAt" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY ("organizationId", "collectionId"),
  CONSTRAINT life_evidence_packs_collection_key UNIQUE ("organizationId", "collectionId", "collectionKind"),
  CONSTRAINT life_evidence_packs_collection_fkey FOREIGN KEY ("organizationId", "collectionId", "collectionKind")
    REFERENCES life_graph_nodes ("organizationId", id, kind) ON UPDATE CASCADE ON DELETE CASCADE,
  CHECK ("collectionKind" = 'EVIDENCE_COLLECTION' AND revision >= 0 AND jsonb_typeof(timeline) = 'array')
);

CREATE INDEX life_evidence_packs_recent_idx ON life_evidence_packs ("organizationId", "updatedAt" DESC, "collectionId");

CREATE TABLE life_evidence_documents (
  "organizationId" text NOT NULL,
  "collectionId" text NOT NULL,
  "documentId" text NOT NULL,
  purpose text NOT NULL,
  mode "LifeEvidenceMode" NOT NULL,
  "sourceHash" text,
  ranges jsonb NOT NULL DEFAULT '[]',
  PRIMARY KEY ("organizationId", "collectionId", "documentId"),
  CONSTRAINT life_evidence_documents_pack_fkey FOREIGN KEY ("organizationId", "collectionId")
    REFERENCES life_evidence_packs ("organizationId", "collectionId") ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT life_evidence_documents_document_fkey FOREIGN KEY ("organizationId", "documentId")
    REFERENCES documents ("organizationId", id) ON UPDATE CASCADE ON DELETE CASCADE,
  CHECK (purpose IN ('PURCHASE', 'WARRANTY', 'POLICY', 'PHOTO', 'CORRESPONDENCE', 'PAYMENT', 'AGREEMENT', 'OTHER')),
  CHECK (jsonb_typeof(ranges) = 'array' AND CASE mode
    WHEN 'ORIGINAL' THEN "sourceHash" IS NULL AND ranges = '[]'::jsonb
    WHEN 'TEXT_COPY' THEN "sourceHash" IS NOT NULL AND "sourceHash" ~ '^[a-f0-9]{64}$' END)
);

CREATE INDEX life_evidence_documents_source_idx ON life_evidence_documents ("organizationId", "documentId");

ALTER TABLE life_evidence_packs ENABLE ROW LEVEL SECURITY;
ALTER TABLE life_evidence_documents ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE life_evidence_packs, life_evidence_documents FROM PUBLIC, anon, authenticated;
