# Server pagination

Pagination is opt-in on the **data source**, not the schema. Omit `pagination` for the default unpaginated behavior, or declare `pagination: { mode: 'page' }` before the first request to enable page mode. Paginated snapshots must include matching page metadata; unpaginated snapshots omit `pagination`. The required fetch signature is `getDashboard(dashboardId, request, signal)` in both modes; there is no legacy overload.

```tsx
import { Dashboard, type DashboardDataSource } from './src';

const source: DashboardDataSource = {
  cacheIdentity: 'tenant-a:authorized-inventory',
  pagination: { mode: 'page' },
  async getDashboard(dashboardId, request, signal) {
    if (request.pagination?.mode !== 'page') throw new Error('Expected page pagination');
    const { pageIndex, pageSize } = request.pagination;
    const response = await fetch(`/api/dashboards/${encodeURIComponent(dashboardId)}?page=${pageIndex + 1}&size=${pageSize}`, { signal });
    if (!response.ok) throw new Error('Could not load this page');
    const result = await response.json();
    return {
      schema: result.schema,
      rows: result.rows,
      aggregates: result.aggregates,
      pagination: { mode: 'page', pageIndex, pageSize, totalRowCount: result.totalRowCount },
    };
  },
};

// Automatic layout includes controls below the table.
<Dashboard dataSource={source} dashboardId="inventory" />

// Composed layout uses the same Root-local state and controls.
<Dashboard.Root dataSource={source} dashboardId="inventory">
  <Dashboard.Toolbar />
  <Dashboard.Features />
  <Dashboard.Table><Dashboard.Footer /></Dashboard.Table>
  <Dashboard.Pagination />
</Dashboard.Root>
```

The consumer owns transport adaptation and `QueryClientProvider`. Normalize your actual API's response in the adapter; the example assumes it already provides schema/rows/aggregates. For unpaginated sources, the engine sends an empty request object (`{}`), snapshots omit `pagination`, and the complete snapshot is rendered without pagination controls. See [getting started](getting-started.md).

## Requests and consistency

At the query boundary, [`validateDashboardSnapshot`](../src/features/validate-dashboard-snapshot.ts) coordinates feature-specific validation before caching a response. Pagination owns its metadata checks through `validatePaginationResult`; `validateDashboardSchema` checks required schema fields and removes unsupported column types. See [schema validation](schema.md#runtime-schema-validation). Rows remain a trusted adapter contract.

- Requests and state use zero-based page indices; labels use one-based page numbers. Initial index is 0 and the default page size is **25**. The **Rows per page** selector offers **25, 50 and 100** in both automatic and composed layouts. No configurable options or controlled pagination API is provided.
- Page responses require an exact, non-negative safe-integer `totalRowCount` for the server dataset, before any page-local filtering. Mode, page index and size must match the request; mismatches become recoverable query errors. Never put a server-clamped different page into the requested page's cache entry.
- For out-of-range requests return the **empty requested page**, with matching index/size and the current total. Normalize APIs that return an out-of-range error in the adapter. Root corrects to `max(0, ceil(totalRowCount / pageSize) - 1)` and fetches that page. A total of zero settles at index 0 without a request loop.
- Schema, current-page rows, optional aggregates and pagination metadata form one consistent snapshot. Aggregates must cover the **complete server result set**, not just the page. No cell requests, second client pagination slice, or client aggregate calculation occurs.
- The server owns deterministic ordering, including a stable unique tie-breaker. Concurrent inserts/deletes can still shift records between offset pages; the engine provides no snapshot isolation.

## Local filtering and sorting

The search label becomes **Filter this page**. Existing filters and sorting operate only on the loaded page, never the entire dataset. The pager discloses this limitation. They do not request another page, reset navigation, or change server totals or aggregates. Filter/sort state keeps its existing Root-local lifecycle across pages and reloads. A page with no local matches still has navigation. Dataset-wide search/order requires a future explicit server request contract and is not implemented.

## State, caching and recovery

Navigation belongs to each mounted Root, independently of cache sharing. Dashboard ID, `cacheIdentity`, or pagination-mode changes reset to page 0 and size 25; recreating a source object with the same scope does not. Source identities must include tenant/authorization scope, never credentials. Unmounting discards navigation state, including page size. Changing size atomically requests page 0 of the new size, clears selection, and resets vertical scrolling. Selecting the current size does nothing. Navigation, reloads, filtering, sorting, mutations, errors/retries and total-count changes retain the selected size.

`dashboardQueryKey(source, dashboardId)` is the dashboard **prefix** for mutations. `dashboardRequestQueryKey(source, dashboardId, request)` is the **exact snapshot key**, adding normalized mode/index/size. Identical requests may share a cached snapshot; different pages, sizes, dashboards and authorization scopes do not. Use the exact helper for snapshot reads/writes, not the prefix. Size changes do **not** invalidate the cache: switching back can reuse a cached first page under normal Query staleness/refetch rules. Mutation invalidation still covers all cached sizes.

Uncached navigation uses the existing loading slot, never the previous page disguised as the requested page. Pager context remains outside loading/empty/error branches. Navigation buttons and the page-size selector are disabled during requests to prevent duplicate transitions. The selector remains available after errors and on empty pages. Once an error settles, users can Retry/Reload the selected page or navigate elsewhere. Cancellation signals reach the adapter and late responses cannot replace a different selected request. Background refreshes retain the current page and normal inert-table behavior; shrinking totals trigger the same out-of-range correction.

The labeled native `nav` contains First, Previous, Next and Last buttons, page count and total, and a native select labeled **Rows per page**. Empty datasets say **0 results**, not “Page 1 of 0”. Status changes are announced politely without programmatically moving focus. Impossible navigation is disabled. Virtualization remains within the loaded page, and navigation clears selection and resets vertical table scrolling, including cached transitions.

## Mutations and selection

Selection is page-local; navigating or changing page size clears it immediately so old-page actions cannot be applied during transitions. When row actions are enabled, the header checkbox selects/deselects all loaded current-page rows, including rows hidden by local filtering or virtualization; partial selection shows a native indeterminate checkbox. See [row actions](row-actions.md#select-all-loaded-rows). There is no cross-page selection or “select all results”. Paginated create/update/delete/bulk-delete cancel requests and invalidate **all cached requests under the dashboard/authorization prefix**. Active Roots refetch their own pages; inactive pages remain stale until reused. Unrelated scopes are untouched. Paginated deletes clear selection and rely on authoritative refetch, without synthesizing replacement rows, counts or aggregates. A last-page deletion may navigate to the new last valid page. Create/update retain the current page; changed records are not guaranteed to appear on it. Unpaginated create/delete keep their existing local append/removal lifecycles.

## Deferred features

Cursor pagination, unknown totals, next-only navigation, arbitrary page input, configurable page-size options, global server filtering/sorting, URL synchronization, persisted preferences, controlled pagination and prefetching are out of scope. See the [demo](../examples/demo.tsx) for a deterministic in-memory paginated adapter and server-side fixture aggregates.
