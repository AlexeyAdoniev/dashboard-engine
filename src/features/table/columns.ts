import { sortFn_basic, sortFn_text, type ColumnDef } from '@tanstack/table-core';
import type { DashboardColumn, DashboardRow } from '../contracts';
import type { DashboardTableFeatures } from './table-config';

export function createColumns(columns: readonly DashboardColumn[]): ColumnDef<DashboardTableFeatures, DashboardRow>[] {
  return columns.map(column => ({
    id: column.id,
    header: column.label,
    // An accessor function keeps dots in field names literal, not nested paths.
    accessorFn: row => row[column.field],
    sortFn: column.type === 'number' ? sortFn_basic : sortFn_text,
    meta: { dashboardColumn: column },
  }));
}
