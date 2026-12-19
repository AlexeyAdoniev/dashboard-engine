import type { ComponentProps } from 'react';
import { DashboardRoot, useDashboardDependencies, useDashboardQuery, useDashboardSchema, useDashboardTable, type DashboardRootProps } from './controller';
import { defaultSlots, Header, Body, TableRow, Cell } from './presentation';
import { Table as TablePrimitive } from './components/ui/table';

export function DashboardToolbar({ children, ...props }: ComponentProps<'div'>) {
  const schema = useDashboardSchema();
  return <div {...props}>{children ?? (schema?.title ? <h2 className="px-4 py-3 text-lg font-semibold">{schema.title}</h2> : null)}</div>;
}
export function DashboardTable() {
  const query = useDashboardQuery();
  const table = useDashboardTable();
  const { slots: overrides, renderers, locale } = useDashboardDependencies();
  const slots = { ...defaultSlots, ...overrides };
  if (query.isPending) return <slots.Loading />;
  if (query.isError) return <slots.Error error={query.error} onRetry={() => { void query.refetch(); }} />;
  if (query.data.rows.length === 0) return <slots.Empty />;
  return <TablePrimitive aria-label={query.data.schema.title ?? query.data.schema.dashboardId}>
    <slots.Header headerGroups={table.getHeaderGroups()} />
    <slots.Body rows={table.getRowModel().rows} RowComponent={slots.Row} CellComponent={slots.Cell}
      renderers={renderers} locale={locale} />
  </TablePrimitive>;
}
const ComposableTable = Object.assign(DashboardTable, { Header, Body, Row: TableRow, Cell });

function AutomaticDashboard(props: DashboardRootProps) {
  return <DashboardRoot {...props}>{props.children ?? <section className="rounded-lg border bg-white text-slate-950">
    <DashboardToolbar />
    <DashboardTable />
  </section>}</DashboardRoot>;
}
export const Dashboard = Object.assign(AutomaticDashboard, {
  Root: DashboardRoot,
  Toolbar: DashboardToolbar,
  Table: ComposableTable,
});
