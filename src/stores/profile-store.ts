'use client';

import { create } from 'zustand';
import type { Profile } from '@/types';
import type {
  CertificationFormData,
  GovCertificationDatabase,
  GovCertificationDefinition,
  UserCertification,
} from '@/types/certifications';

interface ProfileStoreState {
  current: Profile | null;
  loading: boolean;
  error: string | null;
  govDatabase: GovCertificationDatabase | null;
  govDatabaseLoading: boolean;
  govDatabaseError: string | null;
  certificationAnalytics: Record<string, any> | null;
  certificationAnalyticsLoading: boolean;

  setCurrent: (profile: Profile | null) => void;
  setOptimistic: (partial: Record<string, any>) => void;
  fetchProfile: () => Promise<Profile | null>;
  fetchGovDatabase: () => Promise<void>;
  getGovCertificationById: (id: string) => GovCertificationDefinition | null;
  addCertification: (data: CertificationFormData) => Promise<UserCertification>;
  updateCertification: (
    id: string,
    data: Partial<CertificationFormData>
  ) => Promise<UserCertification>;
  deleteCertification: (id: string) => Promise<void>;
  toggleCertificationActivation: (id: string, isActivated: boolean) => Promise<void>;
  refreshCertificationAnalytics: () => Promise<void>;
}

const DEFAULT_GOV_DATABASE: GovCertificationDatabase = {
  certificationCategories: [],
};

export const useProfileStore = create<ProfileStoreState>((set, get) => ({
  current: null,
  loading: false,
  error: null,
  govDatabase: DEFAULT_GOV_DATABASE,
  govDatabaseLoading: false,
  govDatabaseError: null,
  certificationAnalytics: null,
  certificationAnalyticsLoading: false,

  setCurrent: (current) => set({ current }),
  setOptimistic: (partial) =>
    set((state) => ({
      current: state.current ? ({ ...state.current, ...partial } as Profile) : null,
    })),

  fetchProfile: async () => {
    set({ loading: true, error: null });
    try {
      const res = await fetch('/api/v1/profile');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      const profile = json?.data ?? null;
      set({ current: profile, loading: false });
      return profile;
    } catch (err) {
      set({
        loading: false,
        error: err instanceof Error ? err.message : 'Failed to load profile',
      });
      return null;
    }
  },

  fetchGovDatabase: async () => {
    set({ govDatabase: DEFAULT_GOV_DATABASE, govDatabaseLoading: false });
  },

  getGovCertificationById: (id) => {
    const db = get().govDatabase;
    if (!db) return null;
    for (const cat of db.certificationCategories) {
      const found = cat.certifications.find((c) => c.id === id);
      if (found) return found;
    }
    return null;
  },

  addCertification: async (data) => {
    const created: UserCertification = {
      id: `cert_${Date.now()}`,
      certificationId: data.certificationId,
      name: data.name,
      status: data.status || 'active',
      isActivated: data.isActivated ?? true,
      obtainedDate: data.obtainedDate,
      expirationDate: data.expirationDate,
      certificateNumber: data.certificateNumber,
      issuingAuthority: data.issuingAuthority,
      notes: data.notes,
    };
    return created;
  },

  updateCertification: async (id, data) => {
    return {
      id,
      certificationId: data.certificationId || id,
      name: data.name,
      status: data.status || 'active',
      isActivated: data.isActivated ?? true,
      ...data,
    };
  },

  deleteCertification: async () => {},
  toggleCertificationActivation: async () => {},
  refreshCertificationAnalytics: async () => {},
}));

export const useCurrentProfile = () => useProfileStore((s) => s.current);
export const useFetchGovDatabase = () => useProfileStore((s) => s.fetchGovDatabase);
export const useGetGovCertificationById = () =>
  useProfileStore((s) => s.getGovCertificationById);
export const useAddCertification = () => useProfileStore((s) => s.addCertification);
export const useUpdateCertification = () => useProfileStore((s) => s.updateCertification);
export const useDeleteCertification = () => useProfileStore((s) => s.deleteCertification);
export const useToggleCertificationActivation = () =>
  useProfileStore((s) => s.toggleCertificationActivation);
export const useRefreshCertificationAnalytics = () =>
  useProfileStore((s) => s.refreshCertificationAnalytics);
export const useGovDatabase = () => useProfileStore((s) => s.govDatabase);
export const useGovDatabaseLoading = () => useProfileStore((s) => s.govDatabaseLoading);
export const useGovDatabaseError = () => useProfileStore((s) => s.govDatabaseError);
export const useCertificationAnalytics = () =>
  useProfileStore((s) => s.certificationAnalytics);
export const useCertificationAnalyticsLoading = () =>
  useProfileStore((s) => s.certificationAnalyticsLoading);
export const useInitializeStore = () => useProfileStore((s) => s.setCurrent);
export const useFetchProfile = () => useProfileStore((s) => s.fetchProfile);
