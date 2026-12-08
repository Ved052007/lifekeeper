import type { QueryClient } from '@tanstack/react-query';
import { DASHBOARD_OVERVIEW_QUERY_KEY } from './dashboard-overview';

const projections = new Set(['action-center', 'record-insights', 'readiness', 'readiness-picker', 'life-graph', 'evidence-packs', 'evidence-pack-picker']);

export function invalidateRecordProjections(client: QueryClient) {
  return Promise.all([
    client.invalidateQueries({ predicate: query => typeof query.queryKey[0] === 'string' && projections.has(query.queryKey[0]) }),
    client.invalidateQueries({ queryKey: DASHBOARD_OVERVIEW_QUERY_KEY }),
  ]);
}
