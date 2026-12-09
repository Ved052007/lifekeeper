'use client'

import { useQuery, useQueryClient, type UseQueryResult } from '@tanstack/react-query'
import { useAuth } from '@clerk/nextjs'
import type { OverviewStatsData } from '@/components/dashboard/dashboard-stats'
import type { UpcomingActivityItem } from '@/components/dashboard/upcoming-activity'
import type { RecentDocumentItem } from '@/components/dashboard/recent-documents'
import type { InsightItem } from '@/components/dashboard/ai-insights'

export interface DashboardOverviewResponse {
  success: boolean
  greeting: string
  userName: string
  overviewStats: OverviewStatsData & {
    vaultStorageFormatted?: string
    vaultStoragePercent?: number
  }
  upcomingActivity: UpcomingActivityItem[]
  recentDocuments: RecentDocumentItem[]
  aiInsights: InsightItem[]
  error?: string
}

export const DASHBOARD_OVERVIEW_QUERY_KEY = ['dashboard-overview'] as const

export async function fetchDashboardOverview(): Promise<DashboardOverviewResponse> {
  const response = await fetch('/api/v1/dashboard/overview')
  if (!response.ok) {
    throw new Error(`Failed to load dashboard data (Status ${response.status})`)
  }
  const data = (await response.json()) as DashboardOverviewResponse
  if (!data.success) {
    throw new Error(data.error || 'Failed to fetch dashboard data')
  }
  return data
}

export function useDashboardOverview(): UseQueryResult<DashboardOverviewResponse, Error> {
  const { isLoaded, userId, orgId } = useAuth()

  return useQuery<DashboardOverviewResponse, Error>({
    queryKey: [...DASHBOARD_OVERVIEW_QUERY_KEY, userId, orgId],
    queryFn: fetchDashboardOverview,
    enabled: Boolean(isLoaded && userId),
    staleTime: 60_000,
    gcTime: 5 * 60_000,
    refetchOnWindowFocus: false,
    retry: 1,
  })
}

type NavigationData = Pick<DashboardOverviewResponse['overviewStats'], 'vaultStorageFormatted' | 'vaultStoragePercent'> &
  Pick<DashboardOverviewResponse, 'upcomingActivity'>

export function useWorkspaceNavigation(enabled: boolean) {
  const { isLoaded, userId, orgId } = useAuth()
  const queryClient = useQueryClient()
  const overviewKey = [...DASHBOARD_OVERVIEW_QUERY_KEY, userId, orgId]

  return useQuery<NavigationData, Error>({
    queryKey: [...DASHBOARD_OVERVIEW_QUERY_KEY, userId, orgId, 'navigation'],
    enabled: enabled && Boolean(isLoaded && userId),
    initialData: () => {
      const cached = queryClient.getQueryData<DashboardOverviewResponse>(overviewKey)
      if (!cached) return undefined
      return {
        vaultStorageFormatted: cached.overviewStats.vaultStorageFormatted,
        vaultStoragePercent: cached.overviewStats.vaultStoragePercent,
        upcomingActivity: cached.upcomingActivity,
      }
    },
    initialDataUpdatedAt: () => queryClient.getQueryState(overviewKey)?.dataUpdatedAt,
    queryFn: async () => {
      const response = await fetch('/api/v1/dashboard/navigation')
      if (!response.ok) throw new Error('Workspace navigation data unavailable')
      return response.json()
    },
    staleTime: 60_000,
    refetchOnWindowFocus: false,
    retry: 1,
  })
}
