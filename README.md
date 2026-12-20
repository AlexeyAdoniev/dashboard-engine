# Dashboard Engine (beta)

Reusable read-only, schema-driven React tables. No backend or transport is included.

Built on TanStack Table v9 (`useTable`, an explicit `tableFeatures` registry with row selection, scoped column metadata, and `FlexRender`). Row selection is opt-in; no legacy adapter is used.

## Run

```sh
npm install
npm run dev       # in-memory inventory demo
npm run build     # typecheck + production demo build
npm run lint
npx playwright install chromium
npm test          # Vitest unit + real-browser tests
```

`npm run test:unit` and `npm run test:browser` run the suites separately. Browser tests use Vitest's Playwright provider, in-memory sources, and MSW (never a real API). If a browser is already installed, set `CHROMIUM_PATH` to its executable. The generated `public/mockServiceWorker.js` is used only by tests.

## Automatic rendering

Import the public API from `src/index.ts`. The consuming application owns the `QueryClientProvider` and DataSource lifetime:

```tsx
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Dashboard, type DashboardDataSource } from './src';

const client = new QueryClient();
const source: DashboardDataSource = {
  cacheIdentity: 'demo:tenant-a:read-only',
  async getDashboard(dashboardId, signal) {
    // Replace with your adapter. Honor signal; normalize failures to Error
    // (DashboardRequestError is provided). No fetch is performed by the core.
    return {
      schema: {
        version: 1,
        dashboardId,
        title: 'Products',
        rowIdField: 'sku',
        entity: 'Item',
        columns: [
          { id: 'name', field: 'name', label: 'Product', type: 'text' },
          { id: 'price', field: 'price', label: 'Price', type: 'number',
            options: { style: 'currency', currency: 'USD' } },
        ],
      },
      rows: [{ sku: 'p1', name: 'Keyboard', price: 129 }],
    };
  },
};

<QueryClientProvider client={client}>
  <Dashboard dataSource={source} dashboardId="products" locale="en-US" />
</QueryClientProvider>
```

The cache key is `['dashboard', cacheIdentity, dashboardId]`. Identity must include relevant tenant/auth scope but **never credentials**. Change identity when authorization scope changes. QueryClient settings govern retries, staleness, cache lifetime and refetches. A DataSource must return a consistent schema/rows snapshot and honor the supplied cancellation signal. Each schema carries `version: 1` as a marker, not a runtime validator/migration mechanism.

For styling, use Tailwind v4 in the consumer stylesheet and scan the engine's sources (`@source './src'`, adjusted to your layout). `examples/styles.css` demonstrates this. Accessible shadcn-style table primitives live in `src/components/ui/table.tsx`; semantic status badges use CVA. Native table semantics still work without Tailwind.

## Composition and overrides

```tsx
<Dashboard.Root dataSource={source} dashboardId="products" locale="en-US"
  renderers={{ number: ({ value, options, locale }) => <strong>{value}</strong> }}
  slots={{ Empty: () => <p>No products yet.</p> }}>
  <section>
    <Dashboard.Toolbar><h2>Custom heading</h2></Dashboard.Toolbar>
    <Dashboard.Table />
  </section>
</Dashboard.Root>
```

Both modes use the same Root/controller. Root always renders one Reload button before its children, including with custom composition and during loading, empty, or error states. Reload refetches the current dashboard snapshot (schema, rows, and aggregates) through TanStack Query without resetting UI state. It is disabled while a request is in flight; background refreshes keep existing data visible until they finish. Request failures use the existing Error slot and can be retried with Reload or Retry.

Toolbar is optional; it introduces no search, filtering or action UI. The convenience component supplies the toolbar and table if children are omitted. Pure presentational parts remain query-independent; the exported `ReloadButton` accepts `isFetching` and `onReload` props for standalone presentation.

- **Renderers**: typed `text`, `number`, `date`, `status` render functions receive `value`, type-specific `options`, and `locale`. They return presentation and must not fetch data. Use component slots when hooks/local state are needed.
- **Slots**: `Header`, `Body`, `Row`, `Cell`, `Loading`, `Empty`, `Error` are replaceable React components. Default presentational parts are also exposed as `Dashboard.Table.Header/Body/Row/Cell`. They take explicit model/value props, without subscribing to context. Custom Body/Row components should pass the supplied component and formatting props to descendants. Custom Cell components must render a `td` to preserve table semantics.
- **Error slot**: receives `{ error, onRetry }`. Loading, empty success and request failures are distinct states; this is not an Error Boundary. Background request failures show the error slot while Query retains cached data.
- **Hooks**: `useDashboardSchema`, `useDashboardRows`, `useDashboardStatus`, `useDashboardTable`, `useDashboardLocale` and selector-based `useDashboardUiStore`. Hooks must be used under Root.

See exported prop interfaces in `src/presentation.tsx` for custom presentational parts and `examples/demo.tsx` for a complete runnable example.

## Aggregate footer

The footer is opt-in: place `Dashboard.Footer` **inside** `Dashboard.Table`, not beside it. It renders a semantic `tfoot` after the body. The automatic layout remains unchanged.

The API/DataSource supplies optional, already-calculated `aggregates` alongside `schema` and `rows` in the same snapshot:

- Aggregate keys match **column IDs**, not field names. Values are numbers, strings, or `null`. Unknown keys are ignored; missing and null values render empty cells, preserving schema column order and alignment.
- All calculations, including dependencies between aggregates, belong to the API. The frontend only displays the supplied values; there are no calculation callbacks or aggregate props.
- Numbers use the column's number options and current locale; numeric aggregates on other column types use decimal formatting. Strings render as escaped text, not HTML.
- Values refresh with the queried snapshot; formatting refreshes with locale. The DataSource must return consistent schema, rows and aggregates together.
- No footer is rendered if `aggregates` is omitted. Like the table body, the footer is not rendered during loading, errors, or empty results. It accepts native `tfoot` props for styling/accessibility, and optional children for additional footer rows.

See `examples/demo.tsx` for an in-memory snapshot with precomputed stock totals.

## Row actions (beta)

Enable `isRowActionsEnabled` on either `Dashboard` or `Dashboard.Root` to add a **Row actions (beta)** column. The initial feature is single-row selection only: labeled native radio controls support keyboard interaction, and the selected row is highlighted. No mutations or action callbacks are executed.

```tsx
<Dashboard.Root dataSource={source} dashboardId="products" isRowActionsEnabled>
  <Dashboard.Table />
  <SelectedProduct />
</Dashboard.Root>

function SelectedProduct() {
  const { selectedRow, clearSelection } = useDashboardRowActions();
  return <button type="button" disabled={!selectedRow} onClick={clearSelection}>
    {selectedRow ? `Clear selection: ${selectedRow.sku}` : 'No row selected'}
  </button>;
}
```

Import `useDashboardRowActions` from the public API. It returns the selected loaded record (or `undefined`) and `clearSelection`. Selection belongs to each Root, independently of shared Query caches or locale stores. Stable string/number IDs preserve selection across reloads and row reordering; disappearing rows, changed dashboard/source cache identity or row-ID field, and disabling the feature clear selection. Unmounting also clears it. There is no select-all, bulk selection, persistence, or backend action yet.

Default presentation parts receive optional `isRowActionsEnabled` (Header) and `selectionName` (Body/Row) props. Custom headers should include the leading selection column when enabled; custom Body/Row slots should forward `selectionName` so radio groups remain isolated. The default footer adds an empty leading cell to preserve aggregate alignment. Without the flag the table is unchanged.

## State ownership

Each Root creates one vanilla Zustand store for its mount lifetime. Only optional UI locale is stored; schema, rows, requests and caches belong exclusively to TanStack Query. Beta row selection is local controller state; no visibility, ordering or preferences features are added.

- Uncontrolled: `useDashboardLocale().setLocale(...)` updates the instance store.
- External store: pass `store={createDashboardStore('fr-FR')}` (create it outside render or with a lazy initializer). Sharing is intentional and shares locale.
- Controlled: supplying the `locale` prop is authoritative; `setLocale` calls `onLocaleChange` instead of writing the store. Without that callback it is read-only. Explicit `locale={undefined}` controls locale to the environment default. No controlled state is mirrored into Zustand.
- `useDashboardUiStore(selector)` selects the raw store; use `useDashboardLocale` for the effective controlled/uncontrolled value.

## Contract and boundaries

Fields are literal flat keys (including dots); column IDs are distinct from field names. Only schema-declared columns are rendered, in schema order, and all rows retain server order and stable IDs. Multiple columns may present the same field differently. No cell joins or referenced-record requests occur.

Numbers support decimal/currency/percent and maximum fraction digits (currency style requires a code). Percent values are fractions. Dates use medium locale date formatting and optional short time; timestamps default to UTC or use the requested zone. Calendar dates never shift zones. Status maps declarative codes to labels and neutral/success/warning/danger variants. React escapes text; the schema supplies no executable content.

Valid bounded snapshots are assumed. Runtime validation, malformed/null recovery, unknown-type/status fallback, schema migration, search, sorting, filtering, pagination, backend/bulk actions, virtualization and Error Boundaries remain out of scope, as specified in `dashboard-beta-specification.md`.
