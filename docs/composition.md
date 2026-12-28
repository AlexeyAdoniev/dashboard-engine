# Composition and overrides

The example uses `source` from [Automatic rendering](getting-started.md).

```tsx
<Dashboard.Root dataSource={source} dashboardId="products"
  renderers={{ number: ({ value, options }) => <strong>{value}</strong> }}
  slots={{ Empty: () => <p>No products yet.</p> }}>
  <section>
    <Dashboard.Toolbar><h2>Custom heading</h2></Dashboard.Toolbar>
    <Dashboard.ActionBar>
      <Dashboard.RowActions />
      <Dashboard.Features canAddEntity />
    </Dashboard.ActionBar>
    <Dashboard.Table />
    <Dashboard.Pagination />
  </section>
</Dashboard.Root>
```

Both modes use the same Root. `Dashboard.Pagination` (also exported as `DashboardPagination`) uses Root-owned server-page state and renders nothing for unpaginated sources. Place it beside/below the table, not inside its footer, so navigation remains visible for loading, errors and empty pages. Automatic layout includes it by default. See [pagination](pagination.md). `Dashboard.Features` renders the Reload button alongside its children and optional create button, including during loading, empty, or error states. The automatic layout includes Features by default. In composed layouts, include `<Dashboard.Features />` wherever you want these controls; Root itself renders no Reload button. Reload refetches the current dashboard snapshot (schema, rows, and aggregates) through TanStack Query without resetting UI state. It is disabled while a request is in flight; background refreshes keep existing data visible until they finish, but make the table inert (non-interactive), mark it `aria-busy`, and cover it with a visual overlay. Toolbar and other controls outside the table are not made inert. Request failures use the existing Error slot and can be retried with Reload or Retry.

## Toolbar and filter

Toolbar is optional. In page mode its input is labeled “Filter this page”; filtering and sorting are page-local and do not change navigation or server totals. It renders a filter input when `schema.filterColumns` contains at least one supported column ID (`text`, `number`, or `status`); unsupported and unknown IDs are ignored. Filter is case-insensitive and matches any configured column, including status codes and labels. Clearing the input restores all rows, retaining the active [column sort](sorting.md), or server order when unsorted. For example, use `filterColumns: ['name', 'price']` with the [product schema](getting-started.md). Filter matches raw text and number values, not locale-formatted cell output or custom renderer output. If no rows match, the table remains visible with an empty body rather than showing the Empty slot; an opted-in footer still displays the supplied snapshot totals. See [state ownership](state.md) for filter lifecycle behavior.

The convenience component supplies the toolbar, an action bar containing Features, the table, and optional pagination controls if children are omitted. When `isRowActionsEnabled` is true, the action bar also includes row actions. In composed layouts, use `Dashboard.ActionBar` with `Dashboard.RowActions` first and `Dashboard.Features` second: actions stay left, controls stay right, and selection changes do not move the table. Keep the wrapper mounted even when there is no selection. It reserves 4rem, prevents wrapping, and scrolls horizontally on narrow screens rather than growing taller. It accepts native `div` props and children; `DashboardActionBar` and `DashboardActionBarProps` are also named exports. Custom content must fit the reserved height (or explicitly override it with `style`). The wrapper only arranges content; it adds no toolbar role or keyboard behavior, so buttons retain native navigation and semantics. Pure presentational parts remain query-independent; the exported `ReloadButton` accepts `isFetching` and `onReload` props for standalone presentation.

## Customization

- **Renderers**: typed `text`, `number`, `date`, `status` render functions receive `value`, type-specific `options`. They return presentation and must not fetch data. Use component slots when hooks/local state are needed.
- **Slots**: `Header`, `Body`, `Row`, `Cell`, `Loading`, `Empty`, `Error` are replaceable React components. Default presentational parts are also exposed as `Dashboard.Table.Header/Body/Row/Cell`. They take explicit model/value props, without subscribing to context. Custom Body/Row components should pass the supplied component and formatting props to descendants. Custom Cell components must render a `td` to preserve table semantics.
- **Error slot**: receives `{ error, onRetry }`. Loading, empty success and request failures are distinct states; this is not an Error Boundary. Background request failures show the error slot while Query retains cached data.
- **Hooks**: `useDashboardSchema`, `useDashboardRows`, `useDashboardFetchingStatus`, `useDashboardTable`. Hooks must be used under Root.

See the exported prop interfaces alongside [`Header`](../src/features/table/parts/header.tsx), [`Body`](../src/features/table/parts/body.tsx), [`DashboardFooter`](../src/features/table/parts/footer.tsx), [`Row`](../src/features/table/parts/row.tsx), and [`Cell`](../src/features/table/parts/cell.tsx), plus the [`slot types`](../src/features/table/slots.ts), for custom presentational parts. [`examples/demo.tsx`](../examples/demo.tsx) is a complete runnable example.

## Source layout

[`src/index.ts`](../src/index.ts) remains the public entry point. Pagination contracts and controls are exported there alongside the other feature APIs. Implementation modules are grouped by feature rather than separate controller, model, and presentation layers:

```text
src/
  index.ts
  features/
    dashboard.tsx                 # public namespace assembly
    automatic.tsx                 # default layout
    root.tsx                      # shared Root composition
    context.ts                    # shared dependencies
    contracts.ts
    use-dashboard-query.ts
    validate-dashboard-snapshot.ts # combines feature-specific response checks
    validate-dashboard-schema.ts   # required schema fields and unsupported column filtering
    error-boundary.tsx
    tools/
      toolbar.tsx
      filter/
        filter.tsx
        use-filter.ts
        filtering.ts
    actions/
      action-bar.tsx
      action-bar.css
      features.tsx
      reload-button.tsx
      create-entity/
        create-entity-control.tsx
        create-entity-drawer.tsx
      row-actions/
        row-actions.tsx
        use-row-actions.ts
        use-row-selection.ts
        use-delete-rows.ts
        edit-row-drawer.tsx
    table/
      table.tsx
      context.ts
      use-table-model.ts
      columns.ts
      table-config.ts
      slots.ts
      header.tsx
      body.tsx
      row.tsx
      cell.tsx
      states.tsx
      virtualization/
        virtual-body.tsx
        options.ts
      cell-renderers/
        renderers.tsx
        formatting.ts
      footer/
        footer.tsx
    form/
      entity-form.tsx
      use-entity-mutation.ts
      values.ts
      input-renderers/
        inputs.tsx
  components/
    confirm-modal.tsx
    spinner.tsx
    ui/
      table.tsx
```

[`features/dashboard.tsx`](../src/features/dashboard.tsx) assembles the namespace from feature modules. Automatic and composed layouts share [`features/root.tsx`](../src/features/root.tsx), which composes the query, table, shared dependencies, and rendering error boundary. TanStack Query remains the owner of snapshots and requests; [`features/context.ts`](../src/features/context.ts) holds shared dependencies, while table context and model construction live under [`features/table/`](../src/features/table/).

UI, hooks, and helpers are co-located with their owning feature: toolbar/filter under `tools`, action controls and create/edit/delete flows under `actions`, and reusable entity forms and inputs under `form`. Selection hooks live with row actions, but selection remains local to each Root. Table slots, presentational parts, cell renderers, footer, and virtualization live together under `table`; Header/Body/Row/Cell and cell renderers remain query-independent. [`components/`](../src/components/) holds shared UI primitives, not dashboard query or feature state. Consumers continue to import from the public entry point, not these implementation paths.
