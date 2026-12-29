# State ownership

Schema, rows, requests and caches belong to TanStack Query. [Pagination](pagination.md) navigation is local to each Root above the query hook: index 0, default size 25 with selector options 25/50/100. Both reset on dashboard/cache-identity/mode changes, not source object recreation. Size changes atomically reset the index to 0 without invalidating cached pages; reloads, navigation, filtering/sorting, mutations and errors retain the selected size. Request keys include mode and page parameters. Navigation and size changes clear selection and reset vertical scroll; background refresh retains the page, correcting out-of-range indices when totals shrink. There is no persistence, URL synchronization, or controlled pagination API. Beta row selection is local to each Root, with its hooks co-located under `src/features/actions/row-actions/`. Toolbar filter and [column sorting](sorting.md) are TanStack Table's internal `globalFilter` and `sorting` state, local to each Root. Entity creation drafts and mutation status are local to the mounted [entity form](entity-form.md); input changes never update Root or table state. No column visibility, column reordering or preferences features are added.


```tsx
<Dashboard dataSource={source} dashboardId="products"  />
```

## Filter lifecycle

Filter starts empty and survives page navigation, reloads,  dashboard/source changes while the same Root stays mounted. Changing filterable columns does not clear the filter value, even if the toolbar input becomes hidden. Remount the Root (for example, with a different React `key`) to start with fresh local state, or use `useDashboardTable().setGlobalFilter('')` from a descendant to clear filter explicitly. Unmounting discards filter state. Filtering does not clear row selection when the selected record remains in the loaded snapshot; see [row actions](row-actions.md).
