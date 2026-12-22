import type { DashboardColumn, DashboardRow, DashboardSchema } from '../../contracts';

export function getFilterColumns(schema: DashboardSchema | undefined): readonly DashboardColumn[] {
  return schema?.columns.filter(column => schema.filterColumns?.includes(column.id)
    && (column.type === 'text' || column.type === 'number' || column.type === 'status')) ?? [];
}

export function matchesFilter(row: DashboardRow, column: DashboardColumn | undefined, filterValue: string): boolean {
  if (!column) return false;
  const value = String(row[column.field]);
  const filter = filterValue.toLowerCase();
  return value.toLowerCase().includes(filter)
    || (column.type === 'status' && !!column.options.values[value]?.label.toLowerCase().includes(filter));
}
