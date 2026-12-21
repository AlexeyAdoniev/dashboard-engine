import { columnFilteringFeature, createFilteredRowModel, globalFilteringFeature, metaHelper, rowSelectionFeature, tableFeatures, type ColumnDef } from '@tanstack/table-core';
import type { DashboardColumn, DashboardRow, DashboardSchema, DateOptions, NumberOptions } from './contracts';

export function formatNumber(value: number, options?: NumberOptions, locale: string = 'en-US'): string {
  return new Intl.NumberFormat(locale, options).format(value);
}

export function formatDate(value: string, options?: DateOptions, locale: string = 'en-US'): string {
  const isCalendarDate = /^\d{4}-\d{2}-\d{2}$/.test(value);
  const date = new Date(isCalendarDate ? `${value}T00:00:00Z` : value);
  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    ...(options?.format === 'datetime' && !isCalendarDate ? { timeStyle: 'short' } : {}),
    timeZone: isCalendarDate ? 'UTC' : (options?.timeZone ?? 'UTC'),
  }).format(date);
}

// Metadata is scoped to this dashboard table; row actions opt in to selection.
export const dashboardTableFeatures = tableFeatures({
  rowSelectionFeature,
  columnFilteringFeature,
  globalFilteringFeature,
  filteredRowModel: createFilteredRowModel(),
  columnMeta: metaHelper<{ dashboardColumn: DashboardColumn }>(),
});
export type DashboardTableFeatures = typeof dashboardTableFeatures;

export function getFilterColumns(schema: DashboardSchema | undefined): readonly DashboardColumn[] {
  return schema?.columns.filter(column => schema.filterColumns?.includes(column.id)
    && (column.type === 'text' || column.type === 'number' || column.type === 'status')) ?? [];
}

export function createColumns(columns: readonly DashboardColumn[]): ColumnDef<DashboardTableFeatures, DashboardRow>[] {
  return columns.map(column => ({
    id: column.id,
    header: column.label,
    // An accessor function keeps dots in field names literal, not nested paths.
    accessorFn: row => row[column.field],
    meta: { dashboardColumn: column },
  }));
}

