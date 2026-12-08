import { processingSnapshot } from './processing-state';

function asObj(val: unknown): Record<string, any> {
  if (val && typeof val === 'object' && !Array.isArray(val)) {
    return val as Record<string, any>;
  }
  return {};
}

export function serializeDocument(doc: any): any {
  if (!doc) return null;

  const processing = processingSnapshot(doc.processing);
  const content = asObj(doc.content);
  const analysis = asObj(doc.analysis);
  const entitiesObj = asObj(doc.entities);
  const sharing = asObj(doc.sharing);
  const embeddings = asObj(doc.embeddings);
  const revisions = asObj(doc.revisions);

  const sections = Array.isArray(content.sections) ? content.sections : [];
  const tables = Array.isArray(content.tables) ? content.tables : [];
  const images = Array.isArray(content.images) ? content.images : [];
  const entityList = Array.isArray(entitiesObj.entities) ? entitiesObj.entities : [];

  const toIso = (val: unknown): string | undefined => {
    if (!val) return undefined;
    if (val instanceof Date) return val.toISOString();
    if (typeof val === 'string') return val;
    return undefined;
  };

  const rawShare = asObj(sharing.share);
  const sanitizedShare =
    sharing.share && typeof sharing.share === 'object'
      ? (() => {
          const { password: _legacyPassword, passwordHash: _hash, ...rest } = rawShare;
          return {
            ...rest,
            hasPassword: Boolean(rawShare.passwordHash || rawShare.password),
          };
        })()
      : sharing.share ?? null;

  const sanitizedSharing = {
    ...sharing,
    share: sanitizedShare,
  };

  const status = processing.currentStatus;
  const processedAt = processing.completedAt ?? undefined;

  return {
    ...doc,
    id: doc.id,
    name: doc.name,
    type: doc.documentType || doc.type || 'OTHER',
    documentType: doc.documentType || doc.type || 'OTHER',
    folderId: doc.folderId ?? null,
    organizationId: doc.organizationId,
    uploadedById: doc.uploadedById,
    filePath: doc.filePath ?? '',
    mimeType: doc.mimeType ?? 'application/octet-stream',
    size: typeof doc.size === 'number' ? doc.size : 0,
    tags: Array.isArray(doc.tags) ? doc.tags : [],
    description: doc.description ?? '',
    extractedText: doc.extractedText ?? content.extractedText ?? '',
    summary: doc.summary ?? content.summary ?? '',
    isEditable: doc.isEditable ?? true,
    securityClassification: doc.securityClassification ?? 'INTERNAL',
    workflowStatus: doc.workflowStatus ?? 'DRAFT',
    status,
    processingStatus: status,
    progress: processing.progress,
    processedAt,
    processingError: processing.error,
    uploadDate: toIso(doc.uploadDate) ?? toIso(doc.createdAt) ?? new Date().toISOString(),
    lastModified: toIso(doc.lastModified) ?? toIso(doc.updatedAt) ?? new Date().toISOString(),
    createdAt: toIso(doc.createdAt) ?? new Date().toISOString(),
    updatedAt: toIso(doc.updatedAt) ?? new Date().toISOString(),
    processing,
    content: {
      ...content,
      sections,
      tables,
      images,
    },
    analysis: {
      ...analysis,
    },
    entities: {
      ...entitiesObj,
      entities: entityList,
      totalCount: typeof entitiesObj.totalCount === 'number' ? entitiesObj.totalCount : entityList.length,
    },
    sharing: sanitizedSharing,
    embeddings,
    revisions,
    aiData: {
      processedAt,
      status: {
        status,
        progress: processing.progress,
        startedAt: processing.startedAt,
        completedAt: processing.completedAt,
        error: processing.error,
      },
      content: {
        extractedText: doc.extractedText ?? content.extractedText ?? '',
        summary: doc.summary ?? content.summary ?? '',
        keywords: Array.isArray(content.keywords) ? content.keywords : [],
        keyPoints: Array.isArray(content.keyPoints) ? content.keyPoints : [],
        actionItems: Array.isArray(content.actionItems) ? content.actionItems : [],
        questions: Array.isArray(content.questions) ? content.questions : [],
      },
      structure: {
        sections,
        tables,
        images,
      },
      analysis: {
        ...analysis,
        entities: entityList,
        contractAnalysis: analysis.contract ?? analysis.contractAnalysis ?? null,
      },
    },
  };
}
