# Automatic rendering

Import the public API from [`src/index.ts`](../src/index.ts). The consuming application owns the `QueryClientProvider` and DataSource lifetime:

```tsx
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Dashboard, type DashboardDataSource } from './src';

const client = new QueryClient();
const source: DashboardDataSource = {
  cacheIdentity: 'demo:tenant-a:read-only',
  async getDashboard(dashboardId, request, signal) {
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
  <Dashboard dataSource={source} dashboardId="products" />
</QueryClientProvider>
```

The dashboard cache prefix is `['dashboard', cacheIdentity, dashboardId]`; exact snapshot keys append request pagination metadata. Use `dashboardRequestQueryKey(source, dashboardId, request)` for reads/writes and `dashboardQueryKey(source, dashboardId)` for prefix invalidation. Omit `pagination` on sources and snapshots for the default unpaginated behavior. Opt into page mode with `pagination: { mode: 'page' }` on the source and return matching page metadata on each snapshot. `getDashboard(dashboardId, request, signal)` always receives a request object: `{}` for unpaginated reads, or page parameters under `request.pagination`. See [server pagination](pagination.md) to opt into page requests. Identity must include relevant tenant/auth scope but **never credentials**. Change identity when authorization scope changes. QueryClient settings govern retries, staleness, cache lifetime and refetches, except window-focus refetching: `Dashboard` and `Dashboard.Root` explicitly default `refetchOnWindowFocus` to `true`, overriding the QueryClient default for that option. Pass `refetchOnWindowFocus={false}` to disable focus-triggered refetches; normal staleness rules still apply when it is enabled. A DataSource must return a consistent schema/rows snapshot and honor the supplied cancellation signal. Each schema must carry `version: 1`; required schema fields are [validated before caching](schema.md#runtime-schema-validation), and unsupported column types are dropped. No schema migration is performed.

The [in-memory demo](../examples/demo.tsx) demonstrates paginated requests and checks cancellation after simulated latency. Pass the supplied signal directly to your transport adapter's request implementation.

For styling, use Tailwind v4 in the consumer stylesheet and scan the engine's sources (`@source './src'`, adjusted to your layout). [`examples/styles.css`](../examples/styles.css) demonstrates this. Accessible shadcn-style table primitives live in [`src/components/ui/table.tsx`](../src/components/ui/table.tsx); semantic status badges use CVA. Native table semantics still work without Tailwind.
