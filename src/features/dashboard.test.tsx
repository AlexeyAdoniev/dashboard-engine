import { afterEach, describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { cleanup, render } from 'vitest-browser-react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { setupWorker } from 'msw/browser';
import type { ReactNode } from 'react';
import {
  Dashboard, DashboardRequestError, dashboardRequestQueryKey,
  type DashboardDataSource,
} from '../index';
import { memorySource, snapshot } from '../utils/fixtures/dashboard.fixture';

const clients: QueryClient[] = [];
function mount(children: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  clients.push(client);
  return render(<QueryClientProvider client={client}>{children}</QueryClientProvider>);
}
afterEach(async () => {
  await cleanup();
  clients.splice(0).forEach(client => client.clear());
});
describe('dashboard integration', () => {
  it('renders schema-driven columns, formats, flat fields and server row order', async () => {
    const source = memorySource();

    await mount(<Dashboard dataSource={source} dashboardId="orders" />);

    await expect.element(page.getByRole('table', { name: 'Orders' })).toBeVisible();
    expect(page.getByRole('columnheader').elements().map(cell => cell.textContent)).toEqual(['Customer', 'Amount', 'Rate', 'Created', 'Status']);
    await expect.element(page.getByText('$450.50')).toBeVisible();
    await expect.element(page.getByText('25%')).toBeVisible();
    await expect.element(page.getByText('Completed')).toBeVisible();
    await expect.element(page.getByText('never shown')).not.toBeInTheDocument();
    const rows = page.getByRole('row');
    expect(rows.elements().slice(1).map(row => row.getAttribute('data-row-id'))).toEqual(['1002', '1001']);
    await expect.element(rows.nth(1).getByText('Acme Ltd.')).toBeVisible();
    expect(page.getByText('Oct 12, 2026').all()).toHaveLength(2);
    expect(page.getByRole('table').element().querySelector('tfoot')).toBeNull();
  });

  it('distinguishes pending, empty success and request errors, and retries', async () => {
    let resolve!: (data: typeof snapshot) => void;
    const source: DashboardDataSource = {
      cacheIdentity: 'lifecycle',
      getDashboard: vi.fn().mockImplementationOnce(() => new Promise(r => { resolve = r; }))
        .mockRejectedValueOnce(new DashboardRequestError('Service unavailable'))
        .mockResolvedValue(snapshot),
    };
    const view = await mount(<Dashboard dataSource={source} dashboardId="orders" />);
    await expect.element(page.getByRole('status')).toHaveTextContent('Loading dashboard…');

    resolve({ ...snapshot, rows: [] });
    await expect.element(page.getByText('No records to display.')).toBeVisible();
    await view.rerender(<QueryClientProvider client={clients[0]!}><Dashboard dataSource={source} dashboardId="other" /></QueryClientProvider>);
    await expect.element(page.getByRole('alert')).toBeVisible();
    await page.getByRole('button', { name: 'Retry' }).click();

    await expect.element(page.getByRole('table')).toBeVisible();
    expect(source.getDashboard).toHaveBeenCalledTimes(3);
  });

  it('supports composition, typed renderers and component slots with hooks', async () => {
    function CustomEmpty() {
      return <p>No rows</p>;
    }
    const source = memorySource();

    await mount(<Dashboard.Root dataSource={source} dashboardId="orders"
      renderers={{ number: ({ value }) => <strong>Number {value}</strong> }}>
      <aside><Dashboard.Toolbar>Custom heading</Dashboard.Toolbar></aside>
      <Dashboard.Table />
    </Dashboard.Root>);
    await expect.element(page.getByText('Number 450.5')).toBeVisible();
    await cleanup();
    await mount(<Dashboard dataSource={memorySource({ ...snapshot, rows: [] }, 'empty')} dashboardId="orders" slots={{ Empty: CustomEmpty }} />);

    await expect.element(page.getByText('No rows')).toBeVisible();
  });

  it('deduplicates the same source scope while keeping tenants separate', async () => {
    const first = { ...memorySource(), getDashboard: vi.fn(async () => snapshot) };
    const tenantSnapshot = { ...snapshot, schema: { ...snapshot.schema, title: 'Other tenant' } };
    const second = { ...memorySource(tenantSnapshot, 'tenant-two'), getDashboard: vi.fn(async () => tenantSnapshot) };

    await mount(<>
      <Dashboard dataSource={first} dashboardId="orders" />
      <Dashboard dataSource={first} dashboardId="orders" />
      <Dashboard dataSource={second} dashboardId="orders" />
    </>);

    await expect.element(page.getByRole('table', { name: 'Other tenant' })).toBeVisible();
    await expect.poll(() => page.getByRole('table', { name: 'Orders' }).all()).toHaveLength(2);
    expect(first.getDashboard).toHaveBeenCalledTimes(1);
    expect(second.getDashboard).toHaveBeenCalledTimes(1);
  });

  it('renders another dashboard and repeated fields without frontend changes', async () => {
    const inventory: typeof snapshot = {
      schema: {
        version: 1, dashboardId: 'inventory', rowIdField: 'sku', title: 'Inventory',
        columns: [
          { id: 'sku', field: 'sku', label: 'SKU', type: 'text' },
          { id: 'fraction', field: 'remaining', label: 'Fraction', type: 'number' },
          { id: 'percent', field: 'remaining', label: 'Percent', type: 'number', options: { style: 'percent' } },
        ],
      },
      rows: [{ sku: 'widget', remaining: 0.25 }],
    };
    const getDashboard = vi.fn(async (id: string) => id === 'inventory' ? inventory : snapshot);
    const source: DashboardDataSource = { cacheIdentity: 'dynamic', getDashboard };
    const view = await mount(<Dashboard dataSource={source} dashboardId="orders" />);
    await expect.element(page.getByRole('table', { name: 'Orders' })).toBeVisible();

    await view.rerender(<QueryClientProvider client={clients[0]!}>
      <Dashboard dataSource={source} dashboardId="inventory" />
    </QueryClientProvider>);

    await expect.element(page.getByRole('table', { name: 'Inventory' })).toBeVisible();
    expect(page.getByRole('columnheader').elements().map(cell => cell.textContent)).toEqual(['SKU', 'Fraction', 'Percent']);
    await expect.element(page.getByText('0.25')).toBeVisible();
    await expect.element(page.getByText('25%')).toBeVisible();
    await expect.element(page.getByText('Acme Ltd.')).not.toBeInTheDocument();
    await expect.element(page.getByRole('row').nth(1)).toHaveAttribute('data-row-id', 'widget');
  });

  it('refreshes v9 row and header models when the cached snapshot changes', async () => {
    const updatedSnapshot: typeof snapshot = {
      ...snapshot,
      schema: {
        ...snapshot.schema, columns: [
          { id: 'amount', field: 'amount', label: 'Updated amount', type: 'number' },
          { id: 'customer', field: 'customer.name', label: 'Updated customer', type: 'text' },
        ],
      },
      rows: [{ id: '2000', amount: 99, 'customer.name': 'Updated company' }],
    };
    const source: DashboardDataSource = {
      cacheIdentity: 'refreshed-snapshot',
      getDashboard: vi.fn().mockResolvedValueOnce(snapshot).mockResolvedValue(updatedSnapshot),
    };
    await mount(<Dashboard dataSource={source} dashboardId="orders" />);
    await expect.element(page.getByText('Acme Ltd.')).toBeVisible();

    await clients[0]!.refetchQueries();

    await expect.element(page.getByText('Updated company')).toBeVisible();
    expect(page.getByRole('columnheader').elements().map(cell => cell.textContent)).toEqual(['Updated amount', 'Updated customer']);
    await expect.element(page.getByText('99')).toBeVisible();
    await expect.element(page.getByText('Acme Ltd.')).not.toBeInTheDocument();
    await expect.element(page.getByRole('row').nth(1)).toHaveAttribute('data-row-id', '2000');
  });

  it('renders API aggregates in an opt-in semantic footer and refreshes values', async () => {
    const source = memorySource({ ...snapshot, aggregates: { customer: 'Totals', amount: 1000, rate: 0.5 } });
    function Layout() {
      return <Dashboard.Root dataSource={source} dashboardId="orders">
        <Dashboard.Table><Dashboard.Footer data-testid="totals" /></Dashboard.Table>
      </Dashboard.Root>;
    }
    const view = await mount(<Layout />);

    const footer = page.getByTestId('totals');
    await expect.element(footer).toBeVisible();

    expect(footer.element().tagName).toBe('TFOOT');
    expect(footer.element().parentElement?.tagName).toBe('TABLE');
    expect(footer.element().previousElementSibling?.tagName).toBe('TBODY');
    expect(footer.getByRole('cell').elements().map(cell => cell.textContent)).toEqual([
      'Totals', '$1,000.00', '50%', '', '',
    ]);

    clients[0]!.setQueryData(dashboardRequestQueryKey(source, 'orders', {}), {
      ...snapshot, aggregates: { customer: 'Updated totals', amount: 100, rate: 0.1 },
    });
    await expect.element(footer.getByText('$100.00')).toBeVisible();
    await view.rerender(<QueryClientProvider client={clients[0]!}><Layout /></QueryClientProvider>);

    await expect.element(footer.getByText(/100.00/)).toBeVisible();
    // await expect.element(footer.getByText(/10\s*%/)).toBeVisible();
    // await expect.element(footer.getByText('Updated totals')).toBeVisible();
  });

  it('aligns API aggregates by column ID after schema changes, preserves zero and escapes text', async () => {
    const source = memorySource({
      ...snapshot,
      aggregates: { amount: 0, customer: '<b>Total</b>', 'customer.name': 'Wrong field key', extra: 'Hidden', date: null },
    });

    await mount(<Dashboard.Root dataSource={source} dashboardId="orders" >
      <Dashboard.Table><Dashboard.Footer data-testid="totals" /></Dashboard.Table>
    </Dashboard.Root>);
    const footer = page.getByTestId('totals');
    await expect.element(footer).toBeVisible();

    expect(footer.getByRole('cell').elements().map(cell => cell.textContent)).toEqual([
      '<b>Total</b>', '$0.00', '', '', '',
    ]);
    expect(footer.element().querySelector('b')).toBeNull();

    clients[0]!.setQueryData(dashboardRequestQueryKey(source, 'orders', {}), {
      ...snapshot,
      schema: { ...snapshot.schema, columns: [snapshot.schema.columns[1]!, snapshot.schema.columns[0]!] },
      aggregates: { amount: 42, customer: null },
    });

    await expect.poll(() => footer.getByRole('cell').elements().map(cell => cell.textContent)).toEqual(['$42.00', '']);
  });

  it('hides the footer when API aggregates are absent or removed', async () => {
    const source = memorySource();

    await mount(<Dashboard.Root dataSource={source} dashboardId="orders">
      <Dashboard.Table><Dashboard.Footer data-testid="totals" /></Dashboard.Table>
    </Dashboard.Root>);
    await expect.element(page.getByRole('table')).toBeVisible();

    await expect.element(page.getByTestId('totals')).not.toBeInTheDocument();

    clients[0]!.setQueryData(dashboardRequestQueryKey(source, 'orders', {}), {
      ...snapshot, aggregates: { customer: 'Totals' },
    });
    await expect.element(page.getByTestId('totals')).toBeVisible();
    clients[0]!.setQueryData(dashboardRequestQueryKey(source, 'orders', {}), snapshot);

    await expect.element(page.getByTestId('totals')).not.toBeInTheDocument();
  });

  it('does not add a footer to the automatic layout even when API aggregates exist', async () => {
    const source = memorySource({ ...snapshot, aggregates: { amount: 1000 } });

    await mount(<Dashboard dataSource={source} dashboardId="orders" />);
    const table = page.getByRole('table');
    await expect.element(table).toBeVisible();

    expect(table.element().querySelector('tfoot')).toBeNull();
  });

  it('does not render footers for pending, empty or error states', async () => {
    let resolve!: (data: typeof snapshot) => void;
    const source: DashboardDataSource = {
      cacheIdentity: 'footer-states',
      getDashboard: vi.fn().mockImplementationOnce(() => new Promise(r => { resolve = r; }))
        .mockRejectedValueOnce(new Error('Failed')),
    };
    const view = await mount(<Dashboard.Root dataSource={source} dashboardId="empty">
      <Dashboard.Table><Dashboard.Footer data-testid="totals" /></Dashboard.Table>
    </Dashboard.Root>);
    await expect.element(page.getByRole('status')).toHaveTextContent('Loading dashboard…');
    await expect.element(page.getByTestId('totals')).not.toBeInTheDocument();

    resolve({ ...snapshot, rows: [], aggregates: { amount: 0 } });

    await expect.element(page.getByText('No records to display.')).toBeVisible();
    await expect.element(page.getByTestId('totals')).not.toBeInTheDocument();

    await view.rerender(<QueryClientProvider client={clients[0]!}>
      <Dashboard.Root dataSource={source} dashboardId="error">
        <Dashboard.Table><Dashboard.Footer data-testid="totals" /></Dashboard.Table>
      </Dashboard.Root>
    </QueryClientProvider>);

    await expect.element(page.getByRole('alert')).toBeVisible();
    await expect.element(page.getByTestId('totals')).not.toBeInTheDocument();
    await expect.element(page.getByRole('table')).not.toBeInTheDocument();
  });

  it('aborts unused requests', async () => {
    let signal: AbortSignal | undefined;
    const source: DashboardDataSource = {
      cacheIdentity: 'abort',
      getDashboard: vi.fn((_id, _request, requestSignal) => {
        signal = requestSignal;
        return new Promise<typeof snapshot>(() => { });
      }),
    };
    const view = await mount(<Dashboard dataSource={source} dashboardId="orders" />);
    await expect.poll(() => source.getDashboard).toHaveBeenCalledTimes(1);

    await view.unmount();

    expect(signal?.aborted).toBe(true);
  });

  it('adapts a mocked HTTP response through a consumer DataSource (MSW only)', async () => {
    const worker = setupWorker(http.get('/mock/dashboard', () => HttpResponse.json({
      ...snapshot, aggregates: { customer: 'API totals', amount: 1234.5 },
    })));
    await worker.start({ quiet: true });
    const source: DashboardDataSource = {
      cacheIdentity: 'mock-http',
      async getDashboard(_id, _request, signal) {
        const response = await fetch('/mock/dashboard', { signal });
        if (!response.ok) throw new DashboardRequestError('Request failed');
        return response.json();
      },
    };

    try {
      await mount(<Dashboard.Root dataSource={source} dashboardId="orders" >
        <Dashboard.Table><Dashboard.Footer data-testid="api-totals" /></Dashboard.Table>
      </Dashboard.Root>);

      await expect.element(page.getByRole('table')).toBeVisible();
      await expect.element(page.getByText('Acme Ltd.')).toBeVisible();
      const footer = page.getByTestId('api-totals');
      await expect.element(footer.getByText('API totals')).toBeVisible();
      await expect.element(footer.getByText('$1,234.50')).toBeVisible();
    } finally {
      worker.stop();
    }
  });
});
