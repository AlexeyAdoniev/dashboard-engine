import { useMemo } from 'react';
import { useTable } from '@tanstack/react-table';
import type { DashboardDataSource, DashboardRequest, DashboardRow, DashboardSnapshot } from '../contracts';
import { createColumns } from './columns';
import { dashboardTableFeatures } from './table-config';
import { getFilterColumns, matchesFilter } from '../tools/filter/filtering';
import { useRowSelection } from '../actions/row-actions/use-row-selection';

interface DashboardTableOptions {
  dataSource: DashboardDataSource;
  dashboardId: string;
  snapshot: DashboardSnapshot | undefined;
  isRowActionsEnabled: boolean;
  request: DashboardRequest;
}

const emptyRows: DashboardRow[] = [];
const emptyColumns: ReturnType<typeof createColumns> = [];

export function useDashboardTableModel({ dataSource, dashboardId, snapshot, isRowActionsEnabled, request }: DashboardTableOptions) {
  const columns = useMemo(() => snapshot ? createColumns(snapshot.schema.columns) : emptyColumns, [snapshot]);
  const filterColumns = useMemo(() => getFilterColumns(snapshot?.schema), [snapshot]);
  const selectionScope = JSON.stringify([dataSource.cacheIdentity, dashboardId, snapshot?.schema.rowIdField, request.pagination]);
  const { rowSelection, onRowSelectionChange } = useRowSelection({ snapshot, selectionScope, isRowActionsEnabled });

  return useTable({
    features: dashboardTableFeatures,
    data: snapshot?.rows ?? emptyRows,
    columns,
    getRowId: row => String(row[snapshot!.schema.rowIdField]),
    getColumnCanGlobalFilter: column => filterColumns.some(filterColumn => filterColumn.id === column.id),
    globalFilterFn: (row, columnId, filterValue: string) =>
      matchesFilter(row.original, filterColumns.find(column => column.id === columnId), filterValue),
    enableMultiSort: false,
    enableSortingRemoval: true,
    sortDescFirst: false,
    enableRowSelection: isRowActionsEnabled,
    enableMultiRowSelection: true,
    enableSubRowSelection: false,
    enableRowRangeSelection: false,
    state: { rowSelection },
    onRowSelectionChange,
  });
}
