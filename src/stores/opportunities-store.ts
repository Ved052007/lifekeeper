'use client';

import { create } from 'zustand';
import type { SearchFilters } from '@/types';

interface OpportunitiesStore {
  opportunities: any[];
  matchScores: Record<string, number>;
  matchScoreDetails: Record<string, any>;
  searchFilters: SearchFilters;
  loading: boolean;
  error: string | null;
  setMatchScores: (scores: Record<string, number>) => void;
  setMatchScoreDetails: (details: Record<string, any>) => void;
  setSearchFilters: (filters: SearchFilters) => void;
  fetchOpportunities: (
    filters?: SearchFilters,
    page?: number,
    append?: boolean
  ) => Promise<void>;
  invalidateCache: () => void;
}

export const useOpportunitiesStore = create<OpportunitiesStore>((set) => ({
  opportunities: [],
  matchScores: {},
  matchScoreDetails: {},
  searchFilters: {},
  loading: false,
  error: null,
  setMatchScores: (matchScores) => set({ matchScores }),
  setMatchScoreDetails: (matchScoreDetails) => set({ matchScoreDetails }),
  setSearchFilters: (searchFilters) => set({ searchFilters }),
  fetchOpportunities: async (_filters, _page, _append) => {
    set({ loading: false });
  },
  invalidateCache: () => set({ matchScores: {}, matchScoreDetails: {} }),
}));
