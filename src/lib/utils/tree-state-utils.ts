import type { Document, Folder } from '@/types/documents';

export interface TreeSnapshot {
  folders: Folder[];
  documents: Document[];
  currentFolderId: string | null;
  currentFolder: {
    id: string | null;
    folderCount: number;
    documentCount: number;
  };
  stats: {
    totalFolders: number;
    totalDocuments: number;
  };
  timestamp: string;
}

export function captureTreeState(
  folders: Folder[] = [],
  documents: Document[] = [],
  currentFolderId: string | null = null
): TreeSnapshot {
  const folderCount = folders.filter(
    (f) => (f.parentId ?? null) === (currentFolderId ?? null)
  ).length;
  const documentCount = documents.filter(
    (d) => (d.folderId ?? null) === (currentFolderId ?? null)
  ).length;
  return {
    folders,
    documents,
    currentFolderId,
    currentFolder: {
      id: currentFolderId,
      folderCount,
      documentCount,
    },
    stats: {
      totalFolders: folders.length,
      totalDocuments: documents.length,
    },
    timestamp: new Date().toISOString(),
  };
}

export function logTreeStateChange(
  operation: string,
  beforeState: TreeSnapshot,
  afterState: TreeSnapshot,
  metadata?: Record<string, any>
) {
  return {
    operation,
    before: beforeState.stats,
    after: afterState.stats,
    metadata: metadata ?? {},
    timestamp: new Date().toISOString(),
  };
}
