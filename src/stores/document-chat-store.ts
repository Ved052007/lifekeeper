'use client';

import { create } from 'zustand';
import { DEFAULT_TEXT_MODEL, getFallbackTextModels } from '@/lib/ai/fallback-models';
import type {
  Document,
  DocumentCreateInput,
  DocumentFilters,
  DocumentUpdateInput,
  Folder,
  FolderCreateInput,
  FolderUpdateInput,
  SelectedItems,
  SortOption,
  TreeOperationLog,
  TreeOperationResult,
  ViewMode,
} from '@/types/documents';
import type { Organization, User } from '@/types';

export interface AIModelEntry {
  id?: string;
  name: string;
  displayName?: string;
  description: string;
  maxTokens: number;
  costPerPromptToken?: number;
  costPerCompletionToken?: number;
  costPer1KTokens?: { prompt: number; completion: number };
  features: string[];
  provider: string;
  tier: 'fast' | 'balanced' | 'powerful';
  quality?: number;
  speed?: number;
  cost?: number;
  averageLatency?: number | null;
  qualityScore?: number | null;
}

export interface AIFeaturesState {
  openRouterEnabled: boolean;
  costOptimization: boolean;
  realTimeMetrics: boolean;
  advancedSettings: boolean;
}

export interface AIUsageState {
  tokensUsed: number;
  totalCost: number;
  requestsCount: number;
}

export interface AISearchState {
  query: string;
  selectedTier: 'all' | 'fast' | 'balanced' | 'powerful';
  selectedCapabilities: string[];
  filteredModels: AIModelEntry[];
  isSearching: boolean;
}

export interface AISlice {
  selectedModel: string;
  models: AIModelEntry[];
  loading: boolean;
  error: string | null;
  features: AIFeaturesState;
  usage: AIUsageState;
  search: AISearchState;
  setSelectedModel: (modelId: string) => void;
  toggleFeature: (feature: keyof AIFeaturesState, enabled: boolean) => void;
  refreshModels: () => Promise<void>;
  forceRefreshModels: () => Promise<void>;
  resetUsage: () => void;
  trackUsage: (usage: { tokens?: number; cost?: number; requests?: number }) => void;
  updateModelPerformance: (model: string, metrics: Record<string, any>) => void;
  setSearchQuery: (query: string) => void;
  setSelectedTier: (tier: AISearchState['selectedTier']) => void;
  setSelectedCapabilities: (capabilities: string[]) => void;
  toggleCapability: (capability: string) => void;
  clearSearch: () => void;
}

export interface DocumentsSliceState {
  folders: Folder[];
  documents: Document[];
  currentFolderId: string | null;
  selectedItems: SelectedItems;
  loading: boolean;
  error: string | null;
  operationLogs: TreeOperationLog[];
  searchQuery: string;
  searchResults: Document[];
  viewMode: ViewMode;
  sortBy: SortOption;
  sortDirection: 'asc' | 'desc';
  filters: DocumentFilters;

  setFolders: (folders: Folder[]) => void;
  setDocuments: (documents: Document[]) => void;
  setCurrentFolderId: (id: string | null) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  clearError: () => void;
  loadFolders: () => Promise<TreeOperationResult<Folder[]>>;
  createFolder: (input: FolderCreateInput) => Promise<TreeOperationResult<Folder>>;
  updateFolder: (
    folderId: string,
    updates: FolderUpdateInput
  ) => Promise<TreeOperationResult<Folder>>;
  deleteFolder: (folderId: string) => Promise<TreeOperationResult<void>>;
  moveFolder: (
    folderId: string,
    newParentId: string | null
  ) => Promise<TreeOperationResult<Folder>>;
  createDocument: (
    input: DocumentCreateInput
  ) => Promise<TreeOperationResult<Document>>;
  updateDocument: (
    documentId: string,
    updates: DocumentUpdateInput
  ) => Promise<TreeOperationResult<Document>>;
  moveDocument: (
    documentId: string,
    newFolderId: string | null
  ) => Promise<TreeOperationResult<Document>>;
  deleteDocument: (documentId: string) => Promise<TreeOperationResult<void>>;
  navigateToFolder: (folderId: string | null) => void;
  getFolderChildren: (parentId: string | null) => Folder[];
  getFolderPath: (folderId: string) => Folder[];
  getFolderDocuments: (folderId: string | null) => Document[];
  findFolder: (id: string) => Folder | undefined;
  findDocument: (id: string) => Document | undefined;
  searchDocuments: (query: string) => Document[];
  setSearchQuery: (query: string) => void;
  setSearchResults: (results: Document[]) => void;
  clearSearch: () => void;
  setFilters: (filters: Partial<DocumentFilters>) => void;
  clearFilters: () => void;
  setViewMode: (mode: ViewMode) => void;
  setSortBy: (field: SortOption['field'], direction?: 'asc' | 'desc') => void;
  selectDocument: (documentId: string) => void;
  selectFolder: (folderId: string) => void;
  deselectDocument: (documentId: string) => void;
  deselectFolder: (folderId: string) => void;
  selectAll: () => void;
  deselectAll: () => void;
}

export interface DocumentChatStoreState {
  user: User | null;
  organization: Organization | null;
  documents: DocumentsSliceState;
  ai: AISlice;
  setUser: (user: User | null) => void;
  setOrganization: (org: Organization | null) => void;
}

function filterAIModels(
  models: AIModelEntry[],
  search: Pick<AISearchState, 'query' | 'selectedTier' | 'selectedCapabilities'>
): AIModelEntry[] {
  const q = search.query.trim().toLowerCase();
  return models.filter((model) => {
    const matchesQuery =
      !q ||
      [model.id, model.name, model.displayName, model.description].some((v) =>
        v?.toLowerCase().includes(q)
      );
    const matchesTier =
      search.selectedTier === 'all' || model.tier === search.selectedTier;
    const matchesCaps =
      search.selectedCapabilities.length === 0 ||
      search.selectedCapabilities.every((cap) => model.features?.includes(cap));
    return matchesQuery && matchesTier && matchesCaps;
  });
}

function okResult<T>(data: T, operation: string): TreeOperationResult<T> {
  return {
    success: true,
    data,
    operation,
    timestamp: new Date().toISOString(),
  };
}

function errResult<T>(error: string, operation: string): TreeOperationResult<T> {
  return {
    success: false,
    error,
    operation,
    timestamp: new Date().toISOString(),
  };
}

const initialModels: AIModelEntry[] = getFallbackTextModels().map((m) => ({
  ...m,
  id: m.name,
  costPerPromptToken: m.costPer1KTokens.prompt,
  costPerCompletionToken: m.costPer1KTokens.completion,
}));

const rawStore = create<DocumentChatStoreState>((set, get) => {
  const updateDocs = (fn: (docs: DocumentsSliceState) => Partial<DocumentsSliceState>) =>
    set((state) => ({
      documents: {
        ...state.documents,
        ...fn(state.documents),
      },
    }));

  const updateAI = (fn: (ai: AISlice) => Partial<AISlice>) =>
    set((state) => ({
      ai: {
        ...state.ai,
        ...fn(state.ai),
      },
    }));

  return {
    user: null,
    organization: null,
    setUser: (user) => set({ user }),
    setOrganization: (organization) => set({ organization }),

    ai: {
      selectedModel: DEFAULT_TEXT_MODEL,
      models: initialModels,
      loading: false,
      error: null,
      features: {
        openRouterEnabled: true,
        costOptimization: true,
        realTimeMetrics: true,
        advancedSettings: false,
      },
      usage: {
        tokensUsed: 0,
        totalCost: 0,
        requestsCount: 0,
      },
      search: {
        query: '',
        selectedTier: 'all',
        selectedCapabilities: [],
        filteredModels: initialModels,
        isSearching: false,
      },

      setSelectedModel: (selectedModel) => updateAI(() => ({ selectedModel })),
      toggleFeature: (feature, enabled) =>
        updateAI((ai) => ({
          features: { ...ai.features, [feature]: enabled },
        })),
      refreshModels: async () => {
        updateAI(() => ({ loading: true, error: null }));
        try {
          const res = await fetch('/api/v1/ai/models/all');
          if (res.ok) {
            const payload = await res.json();
            let fetched: AIModelEntry[] = [];
            if (Array.isArray(payload)) {
              fetched = payload;
            } else if (Array.isArray(payload?.models)) {
              fetched = payload.models;
            } else if (Array.isArray(payload?.data)) {
              fetched = payload.data;
            } else if (payload && typeof payload === 'object') {
              const combined: AIModelEntry[] = [
                ...(Array.isArray(payload.google) ? payload.google : []),
                ...(Array.isArray(payload.openrouter) ? payload.openrouter : []),
                ...(Array.isArray(payload.imagerouter) ? payload.imagerouter : []),
              ];
              if (combined.length > 0) fetched = combined;
            }
            const list = fetched.length > 0 ? fetched : initialModels;
            updateAI((ai) => ({
              models: list,
              loading: false,
              search: {
                ...ai.search,
                filteredModels: filterAIModels(list, ai.search),
              },
            }));
            return;
          }
        } catch {
          // Fall back silently to built-in catalog
        }
        updateAI((ai) => ({
          models: ai.models.length ? ai.models : initialModels,
          loading: false,
        }));
      },
      forceRefreshModels: async () => {
        await get().ai.refreshModels();
      },
      resetUsage: () =>
        updateAI(() => ({
          usage: { tokensUsed: 0, totalCost: 0, requestsCount: 0 },
        })),
      trackUsage: ({ tokens = 0, cost = 0, requests = 1 }) =>
        updateAI((ai) => ({
          usage: {
            tokensUsed: ai.usage.tokensUsed + tokens,
            totalCost: ai.usage.totalCost + cost,
            requestsCount: ai.usage.requestsCount + requests,
          },
        })),
      updateModelPerformance: () => {},
      setSearchQuery: (query) =>
        updateAI((ai) => {
          const nextSearch = { ...ai.search, query };
          return {
            search: {
              ...nextSearch,
              filteredModels: filterAIModels(ai.models, nextSearch),
            },
          };
        }),
      setSelectedTier: (selectedTier) =>
        updateAI((ai) => {
          const nextSearch = { ...ai.search, selectedTier };
          return {
            search: {
              ...nextSearch,
              filteredModels: filterAIModels(ai.models, nextSearch),
            },
          };
        }),
      setSelectedCapabilities: (selectedCapabilities) =>
        updateAI((ai) => {
          const nextSearch = { ...ai.search, selectedCapabilities };
          return {
            search: {
              ...nextSearch,
              filteredModels: filterAIModels(ai.models, nextSearch),
            },
          };
        }),
      toggleCapability: (capability) =>
        updateAI((ai) => {
          const exists = ai.search.selectedCapabilities.includes(capability);
          const selectedCapabilities = exists
            ? ai.search.selectedCapabilities.filter((c) => c !== capability)
            : [...ai.search.selectedCapabilities, capability];
          const nextSearch = { ...ai.search, selectedCapabilities };
          return {
            search: {
              ...nextSearch,
              filteredModels: filterAIModels(ai.models, nextSearch),
            },
          };
        }),
      clearSearch: () =>
        updateAI((ai) => ({
          search: {
            query: '',
            selectedTier: 'all',
            selectedCapabilities: [],
            filteredModels: ai.models,
            isSearching: false,
          },
        })),
    },

    documents: {
      folders: [],
      documents: [],
      currentFolderId: null,
      selectedItems: { documents: [], folders: [] },
      loading: false,
      error: null,
      operationLogs: [],
      searchQuery: '',
      searchResults: [],
      viewMode: 'grid',
      sortBy: { field: 'lastModified', label: 'Last Modified' },
      sortDirection: 'desc',
      filters: { types: [], tags: [] },

      setFolders: (folders) => updateDocs(() => ({ folders })),
      setDocuments: (documents) => updateDocs(() => ({ documents })),
      setCurrentFolderId: (currentFolderId) => updateDocs(() => ({ currentFolderId })),
      setLoading: (loading) => updateDocs(() => ({ loading })),
      setError: (error) => updateDocs(() => ({ error })),
      clearError: () => updateDocs(() => ({ error: null })),

      loadFolders: async () => {
        try {
          const res = await fetch('/api/v1/folders');
          if (!res.ok) return errResult('Failed to load folders', 'loadFolders');
          const data = await res.json();
          const folders: Folder[] = data?.folders || data?.data || [];
          updateDocs(() => ({ folders }));
          return okResult(folders, 'loadFolders');
        } catch (err) {
          return errResult(
            err instanceof Error ? err.message : 'Failed to load folders',
            'loadFolders'
          );
        }
      },

      createFolder: async (input) => {
        try {
          const res = await fetch('/api/v1/folders', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(input),
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) {
            return errResult(data?.error || 'Failed to create folder', 'createFolder');
          }
          const folder: Folder = data?.folder ||
            data?.data || {
              id: `folder_${Date.now()}`,
              name: input.name,
              description: input.description ?? null,
              parentId: input.parentId ?? null,
              color: input.color ?? '#6b7280',
              organizationId: input.organizationId,
              createdById: get().user?.id || 'system',
              path: [],
              level: 0,
              icon: input.icon ?? null,
              folderType: input.folderType ?? null,
              isSystemFolder: false,
              isPublic: false,
              isProtected: false,
              metadata: null,
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
              deletedAt: null,
            };
          updateDocs((d) => ({ folders: [...d.folders, folder] }));
          return okResult(folder, 'createFolder');
        } catch (err) {
          return errResult(
            err instanceof Error ? err.message : 'Failed to create folder',
            'createFolder'
          );
        }
      },

      updateFolder: async (folderId, updates) => {
        const existing = get().documents.folders.find((f) => f.id === folderId);
        if (!existing) return errResult('Folder not found', 'updateFolder');
        const updated: Folder = {
          ...existing,
          ...updates,
          updatedAt: new Date().toISOString(),
        };
        updateDocs((d) => ({
          folders: d.folders.map((f) => (f.id === folderId ? updated : f)),
        }));
        try {
          await fetch(`/api/v1/folders/${folderId}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(updates),
          });
        } catch {
          // optimistic update retained
        }
        return okResult(updated, 'updateFolder');
      },

      deleteFolder: async (folderId) => {
        try {
          const res = await fetch(`/api/v1/folders/${folderId}`, {
            method: 'DELETE',
          });
          if (!res.ok) {
            const data = await res.json().catch(() => ({}));
            return errResult(data?.error || 'Failed to delete folder', 'deleteFolder');
          }
        } catch {
          // continue local cleanup
        }
        updateDocs((d) => ({
          folders: d.folders.filter((f) => f.id !== folderId),
          documents: d.documents.map((doc) =>
            doc.folderId === folderId ? { ...doc, folderId: null } : doc
          ),
        }));
        return okResult(undefined, 'deleteFolder');
      },

      moveFolder: async (folderId, newParentId) => {
        return get().documents.updateFolder(folderId, { parentId: newParentId });
      },

      createDocument: async (input) => {
        const doc = {
          id: `doc_${Date.now()}`,
          organizationId: input.organizationId,
          uploadedById: get().user?.id || 'system',
          folderId: input.folderId,
          name: input.name || input.file?.name || 'Untitled Document',
          size: input.file?.size || 0,
          mimeType: input.file?.type || 'application/octet-stream',
          filePath: '',
          uploadDate: new Date().toISOString(),
          lastModified: new Date().toISOString(),
          type: 'other',
          documentType: input.documentType || ('OTHER' as any),
          securityClassification: input.securityClassification || ('PUBLIC' as any),
          workflowStatus: input.workflowStatus || ('DRAFT' as any),
          extractedText: '',
          summary: '',
          description: input.description ?? null,
          tags: input.tags || [],
          setAsideType: input.setAsideType ?? null,
          naicsCodes: input.naicsCodes || [],
          isEditable: true,
          content: { sections: [], tables: [], images: [] },
          embeddings: {
            documentId: '',
            documentTitle: input.name || '',
            organizationNamespace: '',
            chunks: [],
            model: '',
            dimensions: 0,
            totalChunks: 0,
            lastProcessed: new Date().toISOString(),
          },
          entities: { entities: [] },
          sharing: { permissions: [], share: null, shareViews: [], comments: [] },
          revisions: { revisions: [] },
          processing: {
            currentStatus: 'PENDING' as any,
            progress: 0,
            currentStep: null,
            estimatedCompletion: null,
            events: [],
          },
          analysis: { contract: null, compliance: null },
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          deletedAt: null,
        } as Document;
        updateDocs((d) => ({ documents: [...d.documents, doc] }));
        return okResult(doc, 'createDocument');
      },

      updateDocument: async (documentId, updates) => {
        const existing = get().documents.documents.find((d) => d.id === documentId);
        if (!existing) return errResult('Document not found', 'updateDocument');
        const updated: Document = {
          ...existing,
          ...updates,
          lastModified: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        updateDocs((d) => ({
          documents: d.documents.map((doc) => (doc.id === documentId ? updated : doc)),
        }));
        try {
          const res = await fetch(`/api/v1/documents/${documentId}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(updates),
          });
          if (!res.ok) {
            const data = await res.json().catch(() => ({}));
            return errResult(data?.error || 'Failed to update document', 'updateDocument');
          }
        } catch (err) {
          return errResult(
            err instanceof Error ? err.message : 'Failed to update document',
            'updateDocument'
          );
        }
        return okResult(updated, 'updateDocument');
      },

      moveDocument: async (documentId, newFolderId) => {
        return get().documents.updateDocument(documentId, { folderId: newFolderId });
      },

      deleteDocument: async (documentId) => {
        try {
          const res = await fetch(`/api/v1/documents/${documentId}`, {
            method: 'DELETE',
          });
          if (!res.ok) {
            const data = await res.json().catch(() => ({}));
            return errResult(data?.error || 'Failed to delete document', 'deleteDocument');
          }
        } catch {
          // continue local cleanup
        }
        updateDocs((d) => ({
          documents: d.documents.filter((doc) => doc.id !== documentId),
        }));
        return okResult(undefined, 'deleteDocument');
      },

      navigateToFolder: (currentFolderId) => updateDocs(() => ({ currentFolderId })),
      getFolderChildren: (parentId) =>
        get().documents.folders.filter((f) => (f.parentId ?? null) === (parentId ?? null)),
      getFolderPath: (folderId) => {
        const folders = get().documents.folders;
        const path: Folder[] = [];
        let curr = folders.find((f) => f.id === folderId);
        const visited = new Set<string>();
        while (curr && !visited.has(curr.id)) {
          visited.add(curr.id);
          path.unshift(curr);
          curr = curr.parentId ? folders.find((f) => f.id === curr?.parentId) : undefined;
        }
        return path;
      },
      getFolderDocuments: (folderId) =>
        get().documents.documents.filter((d) => (d.folderId ?? null) === (folderId ?? null)),
      findFolder: (id) => get().documents.folders.find((f) => f.id === id),
      findDocument: (id) => get().documents.documents.find((d) => d.id === id),
      searchDocuments: (query) => {
        const q = query.trim().toLowerCase();
        if (!q) return [];
        return get().documents.documents.filter(
          (doc) =>
            doc.name.toLowerCase().includes(q) ||
            doc.extractedText?.toLowerCase().includes(q) ||
            doc.tags?.some((t) => t.toLowerCase().includes(q))
        );
      },
      setSearchQuery: (searchQuery) => updateDocs(() => ({ searchQuery })),
      setSearchResults: (searchResults) => updateDocs(() => ({ searchResults })),
      clearSearch: () => updateDocs(() => ({ searchQuery: '', searchResults: [] })),
      setFilters: (filters) =>
        updateDocs((d) => ({ filters: { ...d.filters, ...filters } })),
      clearFilters: () => updateDocs(() => ({ filters: { types: [], tags: [] } })),
      setViewMode: (viewMode) => updateDocs(() => ({ viewMode })),
      setSortBy: (field, direction) =>
        updateDocs((d) => ({
          sortBy: { field, label: field },
          sortDirection: direction ?? d.sortDirection,
        })),
      selectDocument: (documentId) =>
        updateDocs((d) => ({
          selectedItems: {
            ...d.selectedItems,
            documents: d.selectedItems.documents.includes(documentId)
              ? d.selectedItems.documents
              : [...d.selectedItems.documents, documentId],
          },
        })),
      selectFolder: (folderId) =>
        updateDocs((d) => ({
          selectedItems: {
            ...d.selectedItems,
            folders: d.selectedItems.folders.includes(folderId)
              ? d.selectedItems.folders
              : [...d.selectedItems.folders, folderId],
          },
        })),
      deselectDocument: (documentId) =>
        updateDocs((d) => ({
          selectedItems: {
            ...d.selectedItems,
            documents: d.selectedItems.documents.filter((id) => id !== documentId),
          },
        })),
      deselectFolder: (folderId) =>
        updateDocs((d) => ({
          selectedItems: {
            ...d.selectedItems,
            folders: d.selectedItems.folders.filter((id) => id !== folderId),
          },
        })),
      selectAll: () =>
        updateDocs((d) => ({
          selectedItems: {
            documents: d.documents.map((doc) => doc.id),
            folders: d.folders.map((f) => f.id),
          },
        })),
      deselectAll: () =>
        updateDocs(() => ({ selectedItems: { documents: [], folders: [] } })),
    },
  };
});

// Support Immer-style mutative updater callbacks (e.g. `setState((state) => { state.documents.documents.push(...) })`)
const origSetState = rawStore.setState;
rawStore.setState = ((partial: any, replace?: any) => {
  if (typeof partial === 'function') {
    return origSetState((prev) => {
      const cloned: DocumentChatStoreState = {
        ...prev,
        documents: {
          ...prev.documents,
          folders: [...prev.documents.folders],
          documents: [...prev.documents.documents],
        },
        ai: {
          ...prev.ai,
          models: [...prev.ai.models],
          features: { ...prev.ai.features },
          usage: { ...prev.ai.usage },
          search: { ...prev.ai.search },
        },
      };
      const result = partial(cloned);
      return result === undefined ? cloned : result;
    }, replace);
  }
  return origSetState(partial, replace);
}) as typeof rawStore.setState;

export const useDocumentChatStore = rawStore;

export function initializeDocumentChatStore(initialData: {
  folders?: Folder[];
  documents?: Document[];
  user?: User;
  organization?: Organization;
}) {
  useDocumentChatStore.setState((state) => ({
    ...state,
    user: initialData.user ?? state.user,
    organization: initialData.organization ?? state.organization,
    documents: {
      ...state.documents,
      folders: initialData.folders ?? state.documents.folders,
      documents: initialData.documents ?? state.documents.documents,
    },
  }));
}

export function useTree() {
  const docs = useDocumentChatStore((s) => s.documents);
  return {
    state: docs,
    currentFolderId: docs.currentFolderId,
    createDocument: docs.createDocument,
  };
}

export function useTreeNavigation() {
  const folders = useDocumentChatStore((s) => s.documents.folders);
  const currentFolderId = useDocumentChatStore((s) => s.documents.currentFolderId);
  const navigateToFolder = useDocumentChatStore((s) => s.documents.navigateToFolder);
  const getFolderPath = useDocumentChatStore((s) => s.documents.getFolderPath);

  const currentFolder = currentFolderId
    ? folders.find((f) => f.id === currentFolderId) || null
    : null;
  const folderPath = currentFolderId ? getFolderPath(currentFolderId) : [];

  return {
    currentFolderId,
    currentFolder,
    folderPath,
    navigateToFolder,
    navigateToRoot: () => navigateToFolder(null),
  };
}

export function useFolderOperations() {
  const createFolder = useDocumentChatStore((s) => s.documents.createFolder);
  const updateFolder = useDocumentChatStore((s) => s.documents.updateFolder);
  const deleteFolder = useDocumentChatStore((s) => s.documents.deleteFolder);
  const moveFolder = useDocumentChatStore((s) => s.documents.moveFolder);
  const getFolderChildren = useDocumentChatStore((s) => s.documents.getFolderChildren);
  const findFolder = useDocumentChatStore((s) => s.documents.findFolder);
  return {
    createFolder,
    updateFolder,
    deleteFolder,
    moveFolder,
    getFolderChildren,
    findFolder,
  };
}

export function useDocumentOperations() {
  const createDocument = useDocumentChatStore((s) => s.documents.createDocument);
  const updateDocument = useDocumentChatStore((s) => s.documents.updateDocument);
  const moveDocument = useDocumentChatStore((s) => s.documents.moveDocument);
  const deleteDocument = useDocumentChatStore((s) => s.documents.deleteDocument);
  const getFolderDocuments = useDocumentChatStore((s) => s.documents.getFolderDocuments);
  const findDocument = useDocumentChatStore((s) => s.documents.findDocument);
  const searchDocuments = useDocumentChatStore((s) => s.documents.searchDocuments);
  const setSearchQuery = useDocumentChatStore((s) => s.documents.setSearchQuery);
  const setSearchResults = useDocumentChatStore((s) => s.documents.setSearchResults);
  const clearSearch = useDocumentChatStore((s) => s.documents.clearSearch);
  return {
    createDocument,
    updateDocument,
    moveDocument,
    deleteDocument,
    getFolderDocuments,
    findDocument,
    searchDocuments,
    setSearchQuery,
    setSearchResults,
    clearSearch,
  };
}

export const useAI = () => useDocumentChatStore((s) => s.ai);
export const useAIModels = () => useDocumentChatStore((s) => s.ai.models);
export const useAIFeatures = () => useDocumentChatStore((s) => s.ai.features);
export const useAIUsage = () => useDocumentChatStore((s) => s.ai.usage);
