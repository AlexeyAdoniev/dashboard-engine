import { createContext, useContext } from 'react';
import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { dashboardRequestQueryKey, type DashboardDataSource, type DashboardRequest, type DashboardSnapshot } from './contracts';
import { validateDashboardSnapshot } from './validate-dashboard-snapshot';
import { requireContext } from './context';

export const QueryContext = createContext<UseQueryResult<DashboardSnapshot, Error> | null>(null);

export function useDashboardSnapshotQuery(dataSource: DashboardDataSource, dashboardId: string, request: DashboardRequest, shouldRefetchOnWindowFocus: boolean) {
  return useQuery<DashboardSnapshot, Error>({
    queryKey: dashboardRequestQueryKey(dataSource, dashboardId, request),
    queryFn: async ({ signal }) => {
      try {
        return validateDashboardSnapshot(await dataSource.getDashboard(dashboardId, request, signal), request);
      } catch (error) {
        throw error instanceof Error ? error : new Error(String(error));
      }
    },
    placeholderData: () => undefined,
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
