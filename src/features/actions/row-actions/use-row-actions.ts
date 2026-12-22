import { useDashboardTable } from '../../table/context';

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

