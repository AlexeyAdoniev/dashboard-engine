import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import {
  Dashboard, ReloadButton,
  type DashboardDataSource, type DashboardSnapshot, type ErrorProps,
} from '../../index';
import { snapshot } from '../../utils/fixtures/dashboard.fixture';

const clients: QueryClient[] = [];
function mount(children: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  clients.push(client);
  return render(<QueryClientProvider client={client}>{children}</QueryClientProvider>);
}
function deferredSnapshot() {
  let resolve!: (data: DashboardSnapshot) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<DashboardSnapshot>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}
afterEach(() => {
  cleanup();
  clients.splice(0).forEach(client => client.clear());
});

describe('dashboard reload', () => {
  it.each(['automatic', 'custom children', 'root with toolbar', 'root without toolbar', 'root without table'])(
    'renders reload inside Features in %s composition', async layout => {
      const pending = deferredSnapshot();
      const source: DashboardDataSource = {
        cacheIdentity: layout,
        getDashboard: vi.fn().mockReturnValueOnce(pending.promise).mockResolvedValue(snapshot),
      };
      const children = <><Dashboard.Toolbar>Custom heading</Dashboard.Toolbar><Dashboard.Features /><Dashboard.Table /></>;

      if (layout === 'automatic') mount(<Dashboard dataSource={source} dashboardId="orders" />);
      if (layout === 'custom children') mount(<Dashboard dataSource={source} dashboardId="orders">{children}</Dashboard>);
      if (layout === 'root with toolbar') mount(<Dashboard.Root dataSource={source} dashboardId="orders">{children}</Dashboard.Root>);
      if (layout === 'root without toolbar') mount(<Dashboard.Root dataSource={source} dashboardId="orders"><Dashboard.Features /><Dashboard.Table /></Dashboard.Root>);
      if (layout === 'root without table') mount(<Dashboard.Root dataSource={source} dashboardId="orders"><Dashboard.Features /><p>Custom presentation</p></Dashboard.Root>);

      expect(screen.getByRole('button', { name: 'Reload' }).closest('[data-slot="dashboard-control"]')).not.toBeNull();
      expect(screen.getAllByRole('button', { name: 'Reload' })).toHaveLength(1);
      expect((screen.getByRole('button', { name: 'Reload' }) as HTMLButtonElement).disabled).toBe(true);
      pending.resolve(snapshot);
      await waitFor(() => expect((screen.getByRole('button', { name: 'Reload' }) as HTMLButtonElement).disabled).toBe(false));
      fireEvent.click(screen.getByRole('button', { name: 'Reload' }));
      await waitFor(() => expect(source.getDashboard).toHaveBeenCalledTimes(2));
      expect(screen.getAllByRole('button', { name: 'Reload' })).toHaveLength(1);
    },
  );

  it.each(['custom children', 'root without features', 'root without children'])(
    'does not render reload in %s', async layout => {
      const source: DashboardDataSource = {
        cacheIdentity: layout,
        getDashboard: vi.fn().mockResolvedValue(snapshot),
      };

      if (layout === 'custom children') mount(<Dashboard dataSource={source} dashboardId="orders"><Dashboard.Table /></Dashboard>);
      if (layout === 'root without features') mount(<Dashboard.Root dataSource={source} dashboardId="orders"><Dashboard.Table /></Dashboard.Root>);
      if (layout === 'root without children') mount(<Dashboard.Root dataSource={source} dashboardId="orders" />);
      await waitFor(() => expect(source.getDashboard).toHaveBeenCalledTimes(1));

      expect(screen.queryByRole('button', { name: 'Reload' })).toBeNull();
    },
  );

  it('refreshes the complete snapshot without clearing cached data and blocks duplicate requests', async () => {
    const refresh = deferredSnapshot();
    const source: DashboardDataSource = {
      cacheIdentity: 'snapshot-reload',
      getDashboard: vi.fn().mockResolvedValueOnce({ ...snapshot, aggregates: { amount: 450.5 } })
        .mockReturnValueOnce(refresh.promise),
    };
    const updatedSnapshot: DashboardSnapshot = {
      ...snapshot,
      schema: {
        ...snapshot.schema, columns: [
          { id: 'amount', field: 'amount', label: 'Updated amount', type: 'number' },
          { id: 'customer', field: 'customer.name', label: 'Updated customer', type: 'text' },
        ],
      },
      rows: [{ id: '2000', amount: 99, 'customer.name': 'Updated company' }],
      aggregates: { amount: 99, customer: 'Updated totals' },
    };
    mount(<Dashboard.Root dataSource={source} dashboardId="orders" >
      <Dashboard.Features />
      <Dashboard.Table><Dashboard.Footer data-testid="totals" /></Dashboard.Table>
    </Dashboard.Root>);
    await screen.findByText('Acme Ltd.');
    const button = screen.getByRole('button', { name: 'Reload' }) as HTMLButtonElement;

    fireEvent.click(button);
    await waitFor(() => expect(button.disabled).toBe(true));
    fireEvent.click(button);

    expect(button.getAttribute('type')).toBe('button');
    expect(button.getAttribute('aria-busy')).toBe('true');
    expect(source.getDashboard).toHaveBeenCalledTimes(2);
    expect(screen.getByText('Acme Ltd.')).toBeTruthy();
    expect(within(screen.getByTestId('totals')).getByText('$450.50')).toBeTruthy();
    refresh.resolve(updatedSnapshot);
    await screen.findByText('Updated company');
    await waitFor(() => expect(button.disabled).toBe(false));
    expect(button.getAttribute('aria-busy')).toBe('false');
    expect(screen.getAllByRole('columnheader').map(cell => cell.textContent)).toEqual(['Updated amount', 'Updated customer']);
    expect(screen.getAllByRole('row')[1]?.getAttribute('data-row-id')).toBe('2000');
    expect(within(screen.getByTestId('totals')).getByText('Updated totals')).toBeTruthy();
    expect(screen.queryByText('Acme Ltd.')).toBeNull();
  });

  it('keeps reload available with overridden pending, empty and error slots and recovers from failures', async () => {
    const initial = deferredSnapshot();
    const failedRefresh = deferredSnapshot();
    const source: DashboardDataSource = {
      cacheIdentity: 'reload-states',
      getDashboard: vi.fn().mockReturnValueOnce(initial.promise)
        .mockRejectedValueOnce(new Error('Initial reload failed'))
        .mockResolvedValueOnce(snapshot).mockReturnValueOnce(failedRefresh.promise)
        .mockResolvedValue(snapshot),
    };
    const CustomLoading = () => <p>Custom loading</p>;
    const CustomEmpty = () => <p>Custom empty</p>;
    const CustomError = ({ error }: ErrorProps) => <p role="alert">{error.message}</p>;
    mount(<Dashboard dataSource={source} dashboardId="orders" slots={{
      Loading: CustomLoading, Empty: CustomEmpty, Error: CustomError,
    }} />);
    expect(screen.getByText('Custom loading')).toBeTruthy();
    const button = screen.getByRole('button', { name: 'Reload' }) as HTMLButtonElement;

    initial.resolve({ ...snapshot, rows: [] });
    await screen.findByText('Custom empty');
    fireEvent.click(button);
    await screen.findByText('Initial reload failed');
    expect(button.disabled).toBe(false);
    fireEvent.click(button);
    await screen.findByText('Acme Ltd.');
    fireEvent.click(button);
    await waitFor(() => expect(button.disabled).toBe(true));
    failedRefresh.reject(new Error('Background reload failed'));
    await screen.findByText('Background reload failed');
    fireEvent.click(button);

    await screen.findByText('Acme Ltd.');
    expect(source.getDashboard).toHaveBeenCalledTimes(5);
    expect(button.disabled).toBe(false);
    expect(screen.getAllByRole('button', { name: 'Reload' })).toHaveLength(1);
  });

  it('refetches only the current dashboard and source scope after props change', async () => {
    const first: DashboardDataSource = { cacheIdentity: 'first', getDashboard: vi.fn().mockResolvedValue(snapshot) };
    const second: DashboardDataSource = { cacheIdentity: 'second', getDashboard: vi.fn().mockResolvedValue(snapshot) };
    const view = mount(<>
      <section aria-label="target"><Dashboard dataSource={first} dashboardId="orders" /></section>
      <section aria-label="unrelated"><Dashboard dataSource={first} dashboardId="unrelated" /></section>
    </>);
    await waitFor(() => expect(screen.getAllByRole('table')).toHaveLength(2));

    view.rerender(<QueryClientProvider client={clients[0]!}>
      <section aria-label="target"><Dashboard dataSource={second} dashboardId="new-orders" /></section>
      <section aria-label="unrelated"><Dashboard dataSource={first} dashboardId="unrelated" /></section>
    </QueryClientProvider>);
    const button = within(screen.getByRole('region', { name: 'target' })).getByRole('button', { name: 'Reload' }) as HTMLButtonElement;
    await waitFor(() => expect(button.disabled).toBe(false));
    fireEvent.click(button);

    await waitFor(() => expect(second.getDashboard).toHaveBeenCalledTimes(2));
    expect(first.getDashboard).toHaveBeenCalledTimes(2);
    expect(second.getDashboard).toHaveBeenLastCalledWith('new-orders', expect.any(AbortSignal));
  });

  it('shares refresh state and results between observers of the same query without duplicate requests', async () => {
    const refresh = deferredSnapshot();
    const source: DashboardDataSource = {
      cacheIdentity: 'shared-reload',
      getDashboard: vi.fn().mockResolvedValueOnce(snapshot).mockReturnValueOnce(refresh.promise),
    };
    mount(<>
      <Dashboard dataSource={source} dashboardId="orders" />
      <Dashboard.Root dataSource={source} dashboardId="orders"><Dashboard.Features /><Dashboard.Table /></Dashboard.Root>
    </>);
    await waitFor(() => expect(screen.getAllByRole('table')).toHaveLength(2));
    const buttons = screen.getAllByRole('button', { name: 'Reload' }) as HTMLButtonElement[];

    fireEvent.click(buttons[0]!);
    await waitFor(() => expect(buttons.every(button => button.disabled)).toBe(true));
    fireEvent.click(buttons[1]!);
    refresh.resolve({ ...snapshot, rows: [] });

    await waitFor(() => expect(screen.getAllByText('No records to display.')).toHaveLength(2));
    expect(source.getDashboard).toHaveBeenCalledTimes(2);
    expect(buttons.every(button => !button.disabled)).toBe(true);
  });

  it('supports query-independent reload presentation and does not submit a surrounding form', () => {
    const onReload = vi.fn();
    const onSubmit = vi.fn(event => event.preventDefault());
    const view = render(<form onSubmit={onSubmit}><ReloadButton isFetching={false} onReload={onReload} /></form>);

    fireEvent.click(screen.getByRole('button', { name: 'Reload' }));
    view.rerender(<form onSubmit={onSubmit}><ReloadButton isFetching={true} onReload={onReload} /></form>);
    fireEvent.click(screen.getByRole('button', { name: 'Reload' }));

    expect(onReload).toHaveBeenCalledTimes(1);
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Reload' }).getAttribute('aria-busy')).toBe('true');
  });
});
