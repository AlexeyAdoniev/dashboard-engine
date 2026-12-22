import { createContext, useContext } from 'react';
import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { dashboardQueryKey, type DashboardDataSource, type DashboardSnapshot } from './contracts';
import { requireContext } from './context';

export const QueryContext = createContext<UseQueryResult<DashboardSnapshot, Error> | null>(null);

export function useDashboardSnapshotQuery(dataSource: DashboardDataSource, dashboardId: string, shouldRefetchOnWindowFocus: boolean) {
  return useQuery({
    queryKey: dashboardQueryKey(dataSource, dashboardId),
    queryFn: ({ signal }) => dataSource.getDashboard(dashboardId, signal),
    refetchOnWindowFocus: shouldRefetchOnWindowFocus,
  });
}

export const useDashboardQuery = () => requireContext(useContext(QueryContext));
export const useDashboardSchema = () => useDashboardQuery().data?.schema;
export const useDashboardRows = () => useDashboardQuery().data?.rows;

export function useDashboardFetchingStatus() {
  const query = useDashboardQuery();
  return {
    status: query.status,
    isFetching: query.isFetching,
    error: query.error,
    refetch: query.refetch,
  };
}
