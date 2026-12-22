-- Keep the expression identical to lexicalQuery. Long documents have a separately searched tail.
CREATE INDEX documents_assistant_terms ON documents USING GIN ((
    setweight(to_tsvector('english', left(name || ' ' ||
      coalesce(analysis #>> '{intelligence,vendor,value}',''), 8000)), 'A') ||
    to_tsvector('english', left(coalesce("extractedText",''), 32128)) ||
    setweight(to_tsvector('english', left(coalesce(description,'') || ' ' || coalesce(summary,''), 8000)), 'C')
)) WHERE "deletedAt" IS NULL AND "workflowStatus" NOT IN ('ARCHIVED', 'REJECTED');

CREATE INDEX documents_assistant_long ON documents ("organizationId")
WHERE "deletedAt" IS NULL AND "workflowStatus" NOT IN ('ARCHIVED', 'REJECTED')
  AND length("extractedText") > 32128;
