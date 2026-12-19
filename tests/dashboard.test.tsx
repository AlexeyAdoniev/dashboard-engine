import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { setupWorker } from 'msw/browser';
import type { ReactNode } from 'react';
import {
  Dashboard, DashboardRequestError, createDashboardStore, useDashboardLocale,
  type DashboardDataSource,
} from '../src';
import { memorySource, snapshot } from './fixtures';

const clients: QueryClient[] = [];
function mount(children: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  clients.push(client);
  return render(<QueryClientProvider client={client}>{children}</QueryClientProvider>);
}
afterEach(() => {
  cleanup();
  clients.splice(0).forEach(client => client.clear());
});
function LocaleControl() {
  const { locale, setLocale } = useDashboardLocale();
  return <button onClick={() => setLocale('de-DE')}>{locale ?? 'environment'}</button>;
}

describe('dashboard integration', () => {
  it('renders schema-driven columns, formats, flat fields and server row order', async () => {
    const source = memorySource();

    mount(<Dashboard dataSource={source} dashboardId="orders" locale="en-US" />);

    await screen.findByRole('table', { name: 'Orders' });
    expect(screen.getAllByRole('columnheader').map(cell => cell.textContent)).toEqual(['Customer', 'Amount', 'Rate', 'Created', 'Status']);
    expect(screen.getByText('$450.50')).toBeTruthy();
    expect(screen.getByText('25%')).toBeTruthy();
    expect(screen.getByText('Completed')).toBeTruthy();
    expect(screen.queryByText('never shown')).toBeNull();
    const rows = screen.getAllByRole('row').slice(1);
    expect(rows.map(row => row.getAttribute('data-row-id'))).toEqual(['1002', '1001']);
    expect(within(rows[0]!).getByText('Acme Ltd.')).toBeTruthy();
    expect(screen.getAllByText('Oct 12, 2026')).toHaveLength(2);
    expect(screen.getByRole('table').querySelector('tfoot')).toBeNull();
  });

  it('distinguishes pending, empty success and request errors, and retries', async () => {
    let resolve!: (data: typeof snapshot) => void;
    const source: DashboardDataSource = {
      cacheIdentity: 'lifecycle',
      getDashboard: vi.fn().mockImplementationOnce(() => new Promise(r => { resolve = r; }))
        .mockRejectedValueOnce(new DashboardRequestError('Service unavailable'))
        .mockResolvedValue(snapshot),
    };
    const view = mount(<Dashboard dataSource={source} dashboardId="orders" />);
    expect(screen.getByRole('status').textContent).toContain('Loading');

    resolve({ ...snapshot, rows: [] });
    await screen.findByText('No records to display.');
    view.rerender(<QueryClientProvider client={clients[0]!}><Dashboard dataSource={source} dashboardId="other" /></QueryClientProvider>);
    await screen.findByRole('alert');
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    await screen.findByRole('table');
    expect(source.getDashboard).toHaveBeenCalledTimes(3);
  });

  it('supports composition, typed renderers and component slots with hooks', async () => {
    function CustomEmpty() {
      const { locale } = useDashboardLocale();
      return <p>No rows ({locale})</p>;
    }
    const source = memorySource();

    mount(<Dashboard.Root dataSource={source} dashboardId="orders" locale="en-US"
      renderers={{ number: ({ value }) => <strong>Number {value}</strong> }}>
      <aside><Dashboard.Toolbar>Custom heading</Dashboard.Toolbar></aside>
      <Dashboard.Table />
    </Dashboard.Root>);
    await screen.findByText('Number 450.5');
    cleanup();
    mount(<Dashboard dataSource={memorySource({ ...snapshot, rows: [] }, 'empty')} dashboardId="orders"
      locale="en-US" slots={{ Empty: CustomEmpty }} />);

    await screen.findByText('No rows (en-US)');
  });

  it('isolates instance stores and supports external and controlled locale ownership', async () => {
    const externalStore = createDashboardStore('fr-FR');
    const onLocaleChange = vi.fn();
    mount(<>
      <Dashboard.Root dataSource={memorySource()} dashboardId="one"><LocaleControl /></Dashboard.Root>
      <Dashboard.Root dataSource={memorySource()} dashboardId="two"><LocaleControl /></Dashboard.Root>
      <Dashboard.Root dataSource={memorySource()} dashboardId="three" store={externalStore}><LocaleControl /></Dashboard.Root>
      <Dashboard.Root dataSource={memorySource()} dashboardId="four" store={externalStore}
        locale="en-US" onLocaleChange={onLocaleChange}><LocaleControl /></Dashboard.Root>
    </>);

    fireEvent.click(screen.getAllByRole('button', { name: 'environment' })[0]!);
    fireEvent.click(screen.getByRole('button', { name: 'en-US' }));

    expect(screen.getByRole('button', { name: 'de-DE' })).toBeTruthy();
    expect(screen.getAllByRole('button', { name: 'environment' })).toHaveLength(1);
    expect(onLocaleChange).toHaveBeenCalledWith('de-DE');
    expect(externalStore.getState().locale).toBe('fr-FR');
    fireEvent.click(screen.getByRole('button', { name: 'fr-FR' }));
    expect(externalStore.getState().locale).toBe('de-DE');
    expect(screen.getByRole('button', { name: 'en-US' })).toBeTruthy();
  });

  it('deduplicates the same source scope while keeping tenants separate', async () => {
    const first = { ...memorySource(), getDashboard: vi.fn(async () => snapshot) };
    const tenantSnapshot = { ...snapshot, schema: { ...snapshot.schema, title: 'Other tenant' } };
    const second = { ...memorySource(tenantSnapshot, 'tenant-two'), getDashboard: vi.fn(async () => tenantSnapshot) };

    mount(<>
      <Dashboard dataSource={first} dashboardId="orders" />
      <Dashboard dataSource={first} dashboardId="orders" />
      <Dashboard dataSource={second} dashboardId="orders" />
    </>);

    await screen.findByRole('table', { name: 'Other tenant' });
    expect(screen.getAllByRole('table', { name: 'Orders' })).toHaveLength(2);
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
    const source = { cacheIdentity: 'dynamic', getDashboard };
    const view = mount(<Dashboard dataSource={source} dashboardId="orders" locale="en-US" />);
    await screen.findByRole('table', { name: 'Orders' });

    view.rerender(<QueryClientProvider client={clients[0]!}>
      <Dashboard dataSource={source} dashboardId="inventory" locale="en-US" />
    </QueryClientProvider>);

    await screen.findByRole('table', { name: 'Inventory' });
    expect(screen.getAllByRole('columnheader').map(cell => cell.textContent)).toEqual(['SKU', 'Fraction', 'Percent']);
    expect(screen.getByText('0.25')).toBeTruthy();
    expect(screen.getByText('25%')).toBeTruthy();
    expect(screen.queryByText('Acme Ltd.')).toBeNull();
    expect(screen.getAllByRole('row')[1]?.getAttribute('data-row-id')).toBe('widget');
  });

  it('refreshes v9 row and header models when the cached snapshot changes', async () => {
    const updatedSnapshot: typeof snapshot = {
      ...snapshot,
      schema: { ...snapshot.schema, columns: [
        { id: 'amount', field: 'amount', label: 'Updated amount', type: 'number' },
        { id: 'customer', field: 'customer.name', label: 'Updated customer', type: 'text' },
      ] },
      rows: [{ id: '2000', amount: 99, 'customer.name': 'Updated company' }],
    };
    const source: DashboardDataSource = {
      cacheIdentity: 'refreshed-snapshot',
      getDashboard: vi.fn().mockResolvedValueOnce(snapshot).mockResolvedValue(updatedSnapshot),
    };
    mount(<Dashboard dataSource={source} dashboardId="orders" locale="en-US" />);
    await screen.findByText('Acme Ltd.');

    await clients[0]!.refetchQueries();

    await screen.findByText('Updated company');
    expect(screen.getAllByRole('columnheader').map(cell => cell.textContent)).toEqual(['Updated amount', 'Updated customer']);
    expect(screen.getByText('99')).toBeTruthy();
    expect(screen.queryByText('Acme Ltd.')).toBeNull();
    expect(screen.getAllByRole('row')[1]?.getAttribute('data-row-id')).toBe('2000');
  });

  it('renders API aggregates in an opt-in semantic footer and refreshes values and locale', async () => {
    const source = memorySource({ ...snapshot, aggregates: { customer: 'Totals', amount: 1000, rate: 0.5 } });
    function Layout({ locale }: { locale: string }) {
      return <Dashboard.Root dataSource={source} dashboardId="orders" locale={locale}>
        <Dashboard.Table><Dashboard.Footer data-testid="totals" /></Dashboard.Table>
      </Dashboard.Root>;
    }
    const view = mount(<Layout locale="en-US" />);

    const footer = await screen.findByTestId('totals');

    expect(footer.tagName).toBe('TFOOT');
    expect(footer.parentElement?.tagName).toBe('TABLE');
    expect(footer.previousElementSibling?.tagName).toBe('TBODY');
    expect(within(footer).getAllByRole('cell').map(cell => cell.textContent)).toEqual([
      'Totals', '$1,000.00', '50%', '', '',
    ]);

    clients[0]!.setQueryData(['dashboard', source.cacheIdentity, 'orders'], {
      ...snapshot, aggregates: { customer: 'Updated totals', amount: 100, rate: 0.1 },
    });
    await waitFor(() => expect(within(footer).getByText('$100.00')).toBeTruthy());
    view.rerender(<QueryClientProvider client={clients[0]!}><Layout locale="de-DE" /></QueryClientProvider>);

    await waitFor(() => expect(within(footer).getByText(/100,00/)).toBeTruthy());
    expect(within(footer).getByText(/10\s*%/)).toBeTruthy();
    expect(within(footer).getByText('Updated totals')).toBeTruthy();
  });

  it('aligns API aggregates by column ID after schema changes, preserves zero and escapes text', async () => {
    const source = memorySource({
      ...snapshot,
      aggregates: { amount: 0, customer: '<b>Total</b>', 'customer.name': 'Wrong field key', extra: 'Hidden', date: null },
    });

    mount(<Dashboard.Root dataSource={source} dashboardId="orders" locale="en-US">
      <Dashboard.Table><Dashboard.Footer data-testid="totals" /></Dashboard.Table>
    </Dashboard.Root>);
    const footer = await screen.findByTestId('totals');

    expect(within(footer).getAllByRole('cell').map(cell => cell.textContent)).toEqual([
      '<b>Total</b>', '$0.00', '', '', '',
    ]);
    expect(footer.querySelector('b')).toBeNull();

    clients[0]!.setQueryData(['dashboard', source.cacheIdentity, 'orders'], {
      ...snapshot,
      schema: { ...snapshot.schema, columns: [snapshot.schema.columns[1]!, snapshot.schema.columns[0]!] },
      aggregates: { amount: 42, customer: null },
    });

    await waitFor(() => expect(within(footer).getAllByRole('cell').map(cell => cell.textContent)).toEqual(['$42.00', '']));
  });

  it('hides the footer when API aggregates are absent or removed', async () => {
    const source = memorySource();

    mount(<Dashboard.Root dataSource={source} dashboardId="orders">
      <Dashboard.Table><Dashboard.Footer data-testid="totals" /></Dashboard.Table>
    </Dashboard.Root>);
    await screen.findByRole('table');

    expect(screen.queryByTestId('totals')).toBeNull();

    clients[0]!.setQueryData(['dashboard', source.cacheIdentity, 'orders'], {
      ...snapshot, aggregates: { customer: 'Totals' },
    });
    await screen.findByTestId('totals');
    clients[0]!.setQueryData(['dashboard', source.cacheIdentity, 'orders'], snapshot);

    await waitFor(() => expect(screen.queryByTestId('totals')).toBeNull());
  });

  it('does not add a footer to the automatic layout even when API aggregates exist', async () => {
    const source = memorySource({ ...snapshot, aggregates: { amount: 1000 } });

    mount(<Dashboard dataSource={source} dashboardId="orders" />);
    const table = await screen.findByRole('table');

    expect(table.querySelector('tfoot')).toBeNull();
  });

  it('does not render footers for pending, empty or error states', async () => {
    const source: DashboardDataSource = {
      cacheIdentity: 'footer-states',
      getDashboard: vi.fn().mockResolvedValueOnce({ ...snapshot, rows: [], aggregates: { amount: 0 } })
        .mockRejectedValueOnce(new Error('Failed')),
    };
    const view = mount(<Dashboard.Root dataSource={source} dashboardId="empty">
      <Dashboard.Table><Dashboard.Footer data-testid="totals" /></Dashboard.Table>
    </Dashboard.Root>);
    expect(screen.getByRole('status').textContent).toContain('Loading');
    expect(screen.queryByTestId('totals')).toBeNull();

    await screen.findByText('No records to display.');
    expect(screen.queryByTestId('totals')).toBeNull();
    view.rerender(<QueryClientProvider client={clients[0]!}>
      <Dashboard.Root dataSource={source} dashboardId="error">
        <Dashboard.Table><Dashboard.Footer data-testid="totals" /></Dashboard.Table>
      </Dashboard.Root>
    </QueryClientProvider>);
    await screen.findByRole('alert');

    expect(screen.queryByTestId('totals')).toBeNull();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('aborts unused requests', async () => {
    let signal: AbortSignal | undefined;
    const source: DashboardDataSource = {
      cacheIdentity: 'abort',
      getDashboard: vi.fn((_id, requestSignal) => {
        signal = requestSignal;
        return new Promise<typeof snapshot>(() => {});
      }),
    };
    const view = mount(<Dashboard dataSource={source} dashboardId="orders" />);
    await waitFor(() => expect(source.getDashboard).toHaveBeenCalledTimes(1));

    view.unmount();

    expect(signal?.aborted).toBe(true);
  });

  it('adapts a mocked HTTP response through a consumer DataSource (MSW only)', async () => {
    const worker = setupWorker(http.get('/mock/dashboard', () => HttpResponse.json({
      ...snapshot, aggregates: { customer: 'API totals', amount: 1234.5 },
    })));
    await worker.start({ quiet: true });
    const source: DashboardDataSource = {
      cacheIdentity: 'mock-http',
      async getDashboard(_id, signal) {
        const response = await fetch('/mock/dashboard', { signal });
        if (!response.ok) throw new DashboardRequestError('Request failed');
        return response.json();
      },
    };

    try {
      mount(<Dashboard.Root dataSource={source} dashboardId="orders" locale="en-US">
        <Dashboard.Table><Dashboard.Footer data-testid="api-totals" /></Dashboard.Table>
      </Dashboard.Root>);

      await screen.findByRole('table');

      expect(screen.getByText('Acme Ltd.')).toBeTruthy();
      const footer = screen.getByTestId('api-totals');
      expect(within(footer).getByText('API totals')).toBeTruthy();
      expect(within(footer).getByText('$1,234.50')).toBeTruthy();
    } finally {
      worker.stop();
    }
  });
});
