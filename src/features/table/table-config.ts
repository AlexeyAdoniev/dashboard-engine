import { columnFilteringFeature, createFilteredRowModel, createSortedRowModel, globalFilteringFeature, metaHelper, rowSelectionFeature, rowSortingFeature, tableFeatures } from '@tanstack/table-core';
import type { DashboardColumn } from '../contracts';

// Metadata is scoped to this dashboard table; row actions opt in to selection.
export const dashboardTableFeatures = tableFeatures({
  rowSelectionFeature,
  columnFilteringFeature,
  globalFilteringFeature,
  filteredRowModel: createFilteredRowModel(),
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  columnMeta: metaHelper<{ dashboardColumn: DashboardColumn }>(),
});
export type DashboardTableFeatures = typeof dashboardTableFeatures;
