# State ownership

Schema, rows, requests and caches belong exclusively to TanStack Query. Beta row selection is local to each Root, with its hooks co-located under `src/features/actions/row-actions/`. Toolbar filter and [column sorting](sorting.md) are TanStack Table's internal `globalFilter` and `sorting` state, local to each Root. Entity creation drafts and mutation status are local to the mounted [entity form](entity-form.md); input changes never update Root or table state. No column visibility, column reordering or preferences features are added.


```tsx
<Dashboard dataSource={source} dashboardId="products"  />
```

## Filter lifecycle

Filter starts empty and survives reloads,  dashboard/source changes while the same Root stays mounted. Changing filterable columns does not clear the filter value, even if the toolbar input becomes hidden. Remount the Root (for example, with a different React `key`) to start with fresh local state, or use `useDashboardTable().setGlobalFilter('')` from a descendant to clear filter explicitly. Unmounting discards filter state. Filtering does not clear row selection when the selected record remains in the loaded snapshot; see [row actions](row-actions.md).
