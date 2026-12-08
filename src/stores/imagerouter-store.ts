'use client';

import { create } from 'zustand';

export interface ImageRouterModel {
  id: string;
  name: string;
  description?: string;
  provider?: string;
  tier?: 'fast' | 'balanced' | 'powerful';
  features?: string[];
  maxTokens?: number;
  costPerPromptToken?: number;
  costPerCompletionToken?: number;
  pricing?: any;
  pricingUnit?: string;
  supportedParameters?: any;
  parameters?: any;
}

interface ImageRouterStore {
  models: ImageRouterModel[];
  isLoading: boolean;
  error: string | null;
  selectedModel: string | null;
  actions: {
    setModels: (models: ImageRouterModel[]) => void;
    setLoading: (loading: boolean) => void;
    setError: (error: string | null) => void;
    setSelectedModel: (modelId: string | null) => void;
  };
}

export const useImageRouterStore = create<ImageRouterStore>((set) => ({
  models: [],
  isLoading: false,
  error: null,
  selectedModel: null,
  actions: {
    setModels: (models) => set({ models }),
    setLoading: (isLoading) => set({ isLoading }),
    setError: (error) => set({ error }),
    setSelectedModel: (selectedModel) => set({ selectedModel }),
  },
}));
