import { useId, useRef, useLayoutEffect, type ComponentProps } from 'react';
import { useDashboardPagination } from '../pagination/use-pagination';
import { useDashboardDependencies } from '../context';
import { useDashboardQuery } from '../use-dashboard-query';
import { useDashboardTable } from './context';
import { defaultSlots } from './slots';
import { Header, type HeaderProps } from './parts/header';
import { Body } from './parts/body';
import { TableRow } from './parts/row';
import { Cell } from './parts/cell';
import { TableLayout } from './table-layout';
import { VirtualBody } from './virtualization/virtual-body';
import { getScrollProps, getVirtualOptions, type RowVirtualizationOptions } from './virtualization/options';

function getHeaderSelection(table: ReturnType<typeof useDashboardTable>, isRowActionsEnabled: boolean, isFetching: boolean): HeaderProps['selection'] {
  if (!isRowActionsEnabled) return undefined;
  // Selection covers the loaded snapshot, not just locally filtered or virtualized rows.
  const loadedRows = table.getCoreRowModel().rows;
  const selectedCount = loadedRows.reduce((count, row) => count + Number(row.getIsSelected()), 0);
  return {
    isChecked: loadedRows.length > 0 && selectedCount === loadedRows.length,
    isIndeterminate: selectedCount > 0 && selectedCount < loadedRows.length,
    isDisabled: isFetching || loadedRows.length === 0,
    onChange: isSelected => table.setRowSelection(isSelected
      ? Object.fromEntries(loadedRows.map(row => [row.id, true])) : {}),
  };
}

export interface DashboardTableProps extends Pick<ComponentProps<'table'>, 'children'> {
  /** Whole scroll viewport height in pixels, including the header and optional footer. Defaults to 480. */
  heightPx?: number;
  virtualization?: boolean | RowVirtualizationOptions;
}
export function DashboardTable({ children, heightPx, virtualization = false }: DashboardTableProps) {
  const query = useDashboardQuery();
  const table = useDashboardTable();
  const { slots: overrides, renderers, isRowActionsEnabled } = useDashboardDependencies();
  const selectionName = useId();
  const scrollRef = useRef<HTMLDivElement>(null);
  const { pageIndex, pageSize } = useDashboardPagination();
  useLayoutEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [pageIndex, pageSize]);
  const virtualOptions = getVirtualOptions(virtualization);
  const slots = { ...defaultSlots, ...overrides };
  if (query.isPending) return <slots.Loading />;
  if (query.isError) return <slots.Error error={query.error} onRetry={() => { void query.refetch(); }} />;
  if (query.data.rows.length === 0) return <slots.Empty />;
  const label = query.data.schema.title ?? query.data.schema.dashboardId;
  return <div className="relative">
    <div ref={scrollRef} inert={query.isFetching} {...getScrollProps(heightPx ?? virtualOptions.heightPx ?? 480, label)}>
      <TableLayout aria-label={label} aria-busy={query.isFetching} isVirtualized={Boolean(virtualization)}
        isRowActionsEnabled={isRowActionsEnabled} columns={query.data.schema.columns}>
        <slots.Header headerGroups={table.getHeaderGroups()} isRowActionsEnabled={isRowActionsEnabled}
          selection={getHeaderSelection(table, isRowActionsEnabled, query.isFetching)} />
        {virtualization ? <VirtualBody BodyComponent={slots.Body} scrollRef={scrollRef} options={virtualOptions}
          columnCount={query.data.schema.columns.length + Number(isRowActionsEnabled)}
          rows={table.getRowModel().rows} RowComponent={slots.Row} CellComponent={slots.Cell}
          renderers={renderers} selectionName={selectionName} />
          : <slots.Body rows={table.getRowModel().rows} RowComponent={slots.Row} CellComponent={slots.Cell}
            renderers={renderers} selectionName={selectionName} />}
        {children}
      </TableLayout>
    </div>
    {query.isFetching ? <div aria-hidden="true" data-slot="reload-overlay"
      className="absolute inset-0 bg-white/60" /> : null}
  </div>;
}
export const ComposableTable = Object.assign(DashboardTable, { Header, Body, Row: TableRow, Cell });
