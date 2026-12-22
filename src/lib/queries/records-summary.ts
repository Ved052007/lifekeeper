'use client'

import { useAuth } from '@clerk/nextjs'
import { useQuery, useQueryClient, type UseQueryResult } from '@tanstack/react-query'
import type { RecordsSummaryData } from '@/components/records/types'

export const RECORDS_SUMMARY_QUERY_KEY = ['records-summary'] as const

export const EMPTY_RECORDS_SUMMARY: RecordsSummaryData = {
  authenticated: false,
  counts: {
    subscriptions: 0,
    activeSubscriptions: 0,
    bills: 0,
    unpaidBills: 0,
    warranties: 0,
    expiringWarranties: 0,
    assets: 0,
    importantDates: 0,
    upcomingImportantDates: 0,
  },
  metrics: {
    monthlySubscriptionSpend: [],
    unpaidBillsTotal: [],
    totalAssetValue: [],
  },
  vaultDocuments: [],
  approvedDocuments: [],
  linkOptions: {
    subscriptions: [],
    bills: [],
    warranties: [],
    assets: [],
  },
}

export async function fetchRecordsSummary(): Promise<RecordsSummaryData> {
  const res = await fetch('/api/v1/records/summary')
  if (!res.ok) {
    throw new Error('Records summary unavailable')
  }
  const data = await res.json()
  if (!data?.success) {
    throw new Error('Records summary unavailable')
  }
  return data as RecordsSummaryData
}

export function useRecordsSummary(): UseQueryResult<RecordsSummaryData, Error> {
  const { isLoaded, userId, orgId } = useAuth()

  return useQuery<RecordsSummaryData, Error>({
    queryKey: [...RECORDS_SUMMARY_QUERY_KEY, userId, orgId],
    queryFn: fetchRecordsSummary,
    enabled: Boolean(isLoaded && userId),
    staleTime: 60_000,
    gcTime: 5 * 60_000,
    refetchOnWindowFocus: false,
    retry: 1,
  })
}

export function useInvalidateRecordsSummary() {
  const queryClient = useQueryClient()
  return () => {
    void queryClient.invalidateQueries({ queryKey: RECORDS_SUMMARY_QUERY_KEY })
  }
}
