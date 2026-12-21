import { useContext } from 'react';
import { DependenciesContext, QueryContext, TableContext, requireContext } from './context';

export const useDashboardDependencies = () => requireContext(useContext(DependenciesContext));
export const useDashboardQuery = () => requireContext(useContext(QueryContext));
export const useDashboardSchema = () => useDashboardQuery().data?.schema;
export const useDashboardRows = () => useDashboardQuery().data?.rows;
export const useDashboardTable = () => requireContext(useContext(TableContext));

/** Beta: the selected loaded row, or undefined; selection is local to this Root. */
export function useDashboardRowActions() {
  const table = useDashboardTable();
  return {
    selectedRow: table.getSelectedRowModel().rows[0]?.original,
    clearSelection: () => table.resetRowSelection(true),
  };
}

export function useDashboardFetchingStatus() {
  const query = useDashboardQuery();
  return {
    status: query.status,
    isFetching: query.isFetching,
    error: query.error,
    refetch: query.refetch,
  };
}
