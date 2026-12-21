import { useMemo } from 'react';
import { useTable } from '@tanstack/react-table';
import type { DashboardDataSource, DashboardRow, DashboardSnapshot } from '../contracts';
import { createColumns, dashboardTableFeatures, getFilterColumns } from '../model';
import { useRowSelection } from './use-row-selection';

interface DashboardTableOptions {
  dataSource: DashboardDataSource;
  dashboardId: string;
  snapshot: DashboardSnapshot | undefined;
  isRowActionsEnabled: boolean;
}

const emptyRows: DashboardRow[] = [];
const emptyColumns: ReturnType<typeof createColumns> = [];

export function useDashboardTableModel({ dataSource, dashboardId, snapshot, isRowActionsEnabled }: DashboardTableOptions) {
  const columns = useMemo(() => snapshot ? createColumns(snapshot.schema.columns) : emptyColumns, [snapshot]);
  const filterColumns = useMemo(() => getFilterColumns(snapshot?.schema), [snapshot]);
  const selectionScope = JSON.stringify([dataSource.cacheIdentity, dashboardId, snapshot?.schema.rowIdField]);
  const { rowSelection, onRowSelectionChange } = useRowSelection({ snapshot, selectionScope, isRowActionsEnabled });

  return useTable({
    features: dashboardTableFeatures,
    data: snapshot?.rows ?? emptyRows,
    columns,
    getRowId: row => String(row[snapshot!.schema.rowIdField]),
    getColumnCanGlobalFilter: column => filterColumns.some(filterColumn => filterColumn.id === column.id),
    globalFilterFn: (row, columnId, filterValue: string) => {
      const column = filterColumns.find(filterColumn => filterColumn.id === columnId);
      if (!column) return false;
      const value = String(row.original[column.field]);
      const filter = filterValue.toLowerCase();
      return value.toLowerCase().includes(filter)
        || (column.type === 'status' && !!column.options.values[value]?.label.toLowerCase().includes(filter));
    },
    enableRowSelection: isRowActionsEnabled,
    enableMultiRowSelection: false,
    enableSubRowSelection: false,
    enableRowRangeSelection: false,
    state: { rowSelection },
    onRowSelectionChange,
  });
}
