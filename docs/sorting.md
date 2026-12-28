# Column sorting

Sorting is enabled by default in automatic and composed layouts. Click a schema column header, or focus its button and press Enter or Space, to cycle **ascending → descending → unsorted**. An arrow shows direction and the header exposes `aria-sort`. Choosing another column replaces the current sort, including with Shift held. Selection and other utility headers are not sortable.

```tsx
// Automatic: sortable headers are included.
<Dashboard dataSource={source} dashboardId="products" />

// Composed: the same default Header provides sorting.
<Dashboard.Root dataSource={source} dashboardId="products">
  <Dashboard.Table />
</Dashboard.Root>
```

TanStack Table v9 owns sorting state and the sorted row model. This is client-side **display sorting of the loaded bounded snapshot**, not a server request or database-wide sort. With [server pagination](pagination.md), it sorts **only the current page**. It does not reset/request a page or change server totals/aggregates; the pagination controls disclose this limitation. Numbers use native numeric comparison; text, status codes, and date strings use native case-insensitive text comparison on raw field values, not formatted values or custom renderer output. Dates are not parsed or normalized: mixed date formats/time zones are not guaranteed chronological order. Equal values retain server order. Multi-column sorting, custom comparators, and schema sorting configuration are not exposed.

The initial state is unsorted. The third click restores server row order (or server-relative order of the currently filtered subset). Source rows, stable row IDs, schema column order, selection, and supplied aggregates are unchanged. Filtering runs before sorting, and virtualization renders a window of the sorted model; footer values are never recalculated.

Sorting is local to each mounted Root and survives reloads and dashboard/source changes while that Root stays mounted. Remount Root to discard local state, or call `useDashboardTable().resetSorting()` from a descendant to restore unsorted order. Custom Header slots must provide their own accessible sorting controls using the supplied TanStack headers (for example, `header.column.getToggleSortingHandler()` and `getIsSorted()`), or delegate to `Dashboard.Table.Header`.
