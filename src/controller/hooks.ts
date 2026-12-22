import { useContext } from 'react';
import { DependenciesContext, QueryContext, TableContext, requireContext } from './context';

export const useDashboardDependencies = () => requireContext(useContext(DependenciesContext));
export const useDashboardQuery = () => requireContext(useContext(QueryContext));
export const useDashboardSchema = () => useDashboardQuery().data?.schema;
export const useDashboardRows = () => useDashboardQuery().data?.rows;
export const useDashboardTable = () => requireContext(useContext(TableContext));

/** Beta: selected loaded rows; selection is local to this Root. */
export function useDashboardRowActions() {
  const table = useDashboardTable();
  const selectedRows = table.getSelectedRowModel().rows.map(row => row.original);
  return {
    selectedRows,
    selectedRow: selectedRows.length === 1 ? selectedRows[0] : undefined,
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
