import type { ComponentProps } from 'react';
import { useDashboardSchema, useDashboardTable } from '../controller';
import { getFilterColumns } from '../model';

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
