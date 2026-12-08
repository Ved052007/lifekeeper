import type { Document, Folder } from '@/types/documents';

export const TreeUtils = {
  getFolderPath(folders: Folder[], folderId: string | null): Folder[] {
    if (!folderId) return [];
    const path: Folder[] = [];
    let current = folders.find((f) => f.id === folderId);
    const seen = new Set<string>();
    while (current && !seen.has(current.id)) {
      seen.add(current.id);
      path.unshift(current);
      current = current.parentId
        ? folders.find((f) => f.id === current?.parentId)
        : undefined;
    }
    return path;
  },

  getDescendantFolderIds(folders: Folder[], parentId: string): string[] {
    const result: string[] = [];
    const queue = [parentId];
    while (queue.length > 0) {
      const id = queue.shift()!;
      for (const f of folders) {
        if (f.parentId === id) {
          result.push(f.id);
          queue.push(f.id);
        }
      }
    }
    return result;
  },

  getDocumentsInFolder(
    documents: Document[],
    folderId: string | null,
    recursive = false,
    folders: Folder[] = []
  ): Document[] {
    if (!recursive || !folderId) {
      return documents.filter((d) => (d.folderId ?? null) === (folderId ?? null));
    }
    const ids = new Set([folderId, ...this.getDescendantFolderIds(folders, folderId)]);
    return documents.filter((d) => d.folderId && ids.has(d.folderId));
  },
};
