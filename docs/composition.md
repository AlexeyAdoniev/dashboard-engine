# Composition and overrides

The example uses `source` from [Automatic rendering](getting-started.md).

```tsx
<Dashboard.Root dataSource={source} dashboardId="products"
  renderers={{ number: ({ value, options }) => <strong>{value}</strong> }}
  slots={{ Empty: () => <p>No products yet.</p> }}>
  <section>
    <Dashboard.Toolbar><h2>Custom heading</h2></Dashboard.Toolbar>
    <Dashboard.Control />
    <Dashboard.Actions />
    <Dashboard.Table />
  </section>
</Dashboard.Root>
```

Both modes use the same Root/controller. Root always renders one Reload button before its children, including with custom composition and during loading, empty, or error states. Reload refetches the current dashboard snapshot (schema, rows, and aggregates) through TanStack Query without resetting UI state. It is disabled while a request is in flight; background refreshes keep existing data visible until they finish, but make the table inert (non-interactive), mark it `aria-busy`, and cover it with a visual overlay. Toolbar and other controls outside the table are not made inert. Request failures use the existing Error slot and can be retried with Reload or Retry.

## Toolbar and filter

Toolbar is optional. It renders a filter input when `schema.filterColumns` contains at least one supported column ID (`text`, `number`, or `status`); unsupported and unknown IDs are ignored. Filter is case-insensitive and matches any configured column, including status codes and labels. Clearing the input restores all rows in server order. For example, use `filterColumns: ['name', 'price']` with the [product schema](getting-started.md). Filter matches raw text and number values, not locale-formatted cell output or custom renderer output. If no rows match, the table remains visible with an empty body rather than showing the Empty slot; an opted-in footer still displays the supplied snapshot totals. See [state ownership](state.md) for filter lifecycle behavior.

The convenience component supplies the toolbar and table if children are omitted. Pure presentational parts remain query-independent; the exported `ReloadButton` accepts `isFetching` and `onReload` props for standalone presentation.

## Customization

- **Renderers**: typed `text`, `number`, `date`, `status` render functions receive `value`, type-specific `options`. They return presentation and must not fetch data. Use component slots when hooks/local state are needed.
- **Slots**: `Header`, `Body`, `Row`, `Cell`, `Loading`, `Empty`, `Error` are replaceable React components. Default presentational parts are also exposed as `Dashboard.Table.Header/Body/Row/Cell`. They take explicit model/value props, without subscribing to context. Custom Body/Row components should pass the supplied component and formatting props to descendants. Custom Cell components must render a `td` to preserve table semantics.
- **Error slot**: receives `{ error, onRetry }`. Loading, empty success and request failures are distinct states; this is not an Error Boundary. Background request failures show the error slot while Query retains cached data.
- **Hooks**: `useDashboardSchema`, `useDashboardRows`, `useDashboardFetchingStatus`, `useDashboardTable`. Hooks must be used under Root.

See exported prop interfaces in [`src/presentation.tsx`](../src/presentation.tsx) for custom presentational parts and [`examples/demo.tsx`](../examples/demo.tsx) for a complete runnable example.

## Source layout

[`src/dashboard.tsx`](../src/dashboard.tsx) assembles the public namespace and preserves the named exports. Each top-level namespace member has its own module in [`src/dashboard/`](../src/dashboard/): `root.tsx`, `toolbar.tsx`, `actions.tsx`, `control.tsx`, `table.tsx`, and `footer.tsx`. `automatic.tsx` defines the default layout, `virtual-body.tsx` handles virtual row rendering, and `shared.ts` contains shared virtualization types and helpers. The Root module re-exports the existing controller Root, keeping query and state ownership in the controller. Table's Header/Body/Row/Cell remain query-independent presentation components.
