import { columnFilteringFeature, createFilteredRowModel, globalFilteringFeature, metaHelper, rowSelectionFeature, tableFeatures } from '@tanstack/table-core';
import type { DashboardColumn } from '../contracts';

// Metadata is scoped to this dashboard table; row actions opt in to selection.
export const dashboardTableFeatures = tableFeatures({
  rowSelectionFeature,
  columnFilteringFeature,
  globalFilteringFeature,
  filteredRowModel: createFilteredRowModel(),
  columnMeta: metaHelper<{ dashboardColumn: DashboardColumn }>(),
});
export type DashboardTableFeatures = typeof dashboardTableFeatures;
