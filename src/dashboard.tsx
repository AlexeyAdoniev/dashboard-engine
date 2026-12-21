import { useId, useState, type ComponentProps } from 'react';
import { ConfirmModal } from './confirm-modal';
import { DashboardRoot, useDashboardDependencies, useDashboardQuery, useDashboardRowActions, useDashboardSchema, useDashboardTable, type DashboardRootProps } from './controller';
import { defaultSlots, Header, Body, TableRow, Cell } from './presentation';
import { Table as TablePrimitive, TableFooter, TableRow as FooterRow, TableCell } from './components/ui/table';
import { formatNumber, getFilterColumns } from './model';
import { DashboardControl } from './control';
export { DashboardControl, type DashboardControlProps } from './control';

export function DashboardToolbar({ children, ...props }: ComponentProps<'div'>) {
  const schema = useDashboardSchema();
  const table = useDashboardTable();
  const hasFilterColumns = getFilterColumns(schema).length > 0;
  return <div {...props}>
    {children ?? (schema?.title ? <h2 className="px-4 py-3 text-lg font-semibold">{schema.title}</h2> : null)}
    {hasFilterColumns ? <input type="search" aria-label="Filter rows" placeholder="Filter rows…"
      className="mx-4 mb-3 rounded-md border px-3 py-2 text-sm"
      value={table.state.globalFilter ?? ''} onChange={event => table.setGlobalFilter(event.currentTarget.value)} /> : null}
  </div>;
}
export function DashboardActions() {
  const { selectedRow } = useDashboardRowActions();
  return selectedRow ? <RowActionButtons /> : null;
}
function RowActionButtons() {
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const closeConfirmation = () => setIsConfirmOpen(false);
  return <div role="group" aria-label="Row actions" className="flex items-center gap-2 border-b px-4 py-3">
    <button type="button" className="rounded-md border px-3 py-2 text-sm font-medium focus-visible:outline-2">Edit</button>
    <button type="button" onClick={() => setIsConfirmOpen(true)}
      className="rounded-md border px-3 py-2 text-sm font-medium text-red-700 focus-visible:outline-2">Delete</button>
    <ConfirmModal isOpen={isConfirmOpen} title="Delete selected row?"
      description="Are you sure you want to delete the selected row?"
      onConfirm={closeConfirmation} onCancel={closeConfirmation} />
  </div>;
}
export function DashboardTable({ children }: Pick<ComponentProps<'table'>, 'children'>) {
  const query = useDashboardQuery();
  const table = useDashboardTable();
  const { slots: overrides, renderers, isRowActionsEnabled } = useDashboardDependencies();
  const selectionName = useId();
  const slots = { ...defaultSlots, ...overrides };
  if (query.isPending) return <slots.Loading />;
  if (query.isError) return <slots.Error error={query.error} onRetry={() => { void query.refetch(); }} />;
  if (query.data.rows.length === 0) return <slots.Empty />;
  return <div className="relative">
    <div inert={query.isFetching}>
      <TablePrimitive aria-label={query.data.schema.title ?? query.data.schema.dashboardId} aria-busy={query.isFetching}>
        <slots.Header headerGroups={table.getHeaderGroups()} isRowActionsEnabled={isRowActionsEnabled} />
        <slots.Body rows={table.getRowModel().rows} RowComponent={slots.Row} CellComponent={slots.Cell}
          renderers={renderers} selectionName={selectionName} />
        {children}
      </TablePrimitive>
    </div>
    {query.isFetching ? <div aria-hidden="true" data-slot="reload-overlay"
      className="absolute inset-0 bg-white/60" /> : null}
  </div>;
}
export type DashboardFooterProps = ComponentProps<'tfoot'>;
export function DashboardFooter({ children, ...props }: DashboardFooterProps) {
  const { data } = useDashboardQuery();
  const { isRowActionsEnabled } = useDashboardDependencies();
  const aggregates = data?.aggregates;
  if (!data || !aggregates) return null;
  return <TableFooter {...props}>
    <FooterRow>
      {isRowActionsEnabled ? <TableCell /> : null}
      {data.schema.columns.map(column => {
        const value = Object.hasOwn(aggregates, column.id) ? aggregates[column.id] : null;
        const content = typeof value === 'number'
          ? formatNumber(value, column.type === 'number' ? column.options : undefined)
          : value;
        return <TableCell key={column.id}>{content}</TableCell>;
      })}</FooterRow>
    {children}
  </TableFooter>;
}
const ComposableTable = Object.assign(DashboardTable, { Header, Body, Row: TableRow, Cell });

function AutomaticDashboard(props: DashboardRootProps) {
  return <DashboardRoot {...props}>{props.children ?? <section className="rounded-lg border bg-white text-slate-950">
    <DashboardToolbar />
    <DashboardActions />
    {/* <DashboardControl canAddEntity /> */}
    <DashboardTable />
  </section>}</DashboardRoot>;
}
export const Dashboard = Object.assign(AutomaticDashboard, {
  Root: DashboardRoot,
  Toolbar: DashboardToolbar,
  Actions: DashboardActions,
  Control: DashboardControl,
  Table: ComposableTable,
  Footer: DashboardFooter,
});
