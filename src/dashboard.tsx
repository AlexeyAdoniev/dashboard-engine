import type { ComponentProps } from 'react';
import { DashboardRoot, useDashboardDependencies, useDashboardQuery, useDashboardSchema, useDashboardTable, type DashboardRootProps } from './controller';
import { defaultSlots, Header, Body, TableRow, Cell } from './presentation';
import { Table as TablePrimitive, TableFooter, TableRow as FooterRow, TableCell } from './components/ui/table';
import { formatNumber } from './model';

export function DashboardToolbar({ children, ...props }: ComponentProps<'div'>) {
  const schema = useDashboardSchema();
  return <div {...props}>{children ?? (schema?.title ? <h2 className="px-4 py-3 text-lg font-semibold">{schema.title}</h2> : null)}</div>;
}
export function DashboardTable({ children }: Pick<ComponentProps<'table'>, 'children'>) {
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
    {children}
  </TablePrimitive>;
}
export type DashboardFooterProps = ComponentProps<'tfoot'>;
export function DashboardFooter({ children, ...props }: DashboardFooterProps) {
  const { data } = useDashboardQuery();
  const { locale } = useDashboardDependencies();
  const aggregates = data?.aggregates;
  if (!data || !aggregates) return null;
  return <TableFooter {...props}>
    <FooterRow>{data.schema.columns.map(column => {
      const value = Object.hasOwn(aggregates, column.id) ? aggregates[column.id] : null;
      const content = typeof value === 'number'
        ? formatNumber(value, column.type === 'number' ? column.options : undefined, locale)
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
    <DashboardTable />
  </section>}</DashboardRoot>;
}
export const Dashboard = Object.assign(AutomaticDashboard, {
  Root: DashboardRoot,
  Toolbar: DashboardToolbar,
  Table: ComposableTable,
  Footer: DashboardFooter,
});
