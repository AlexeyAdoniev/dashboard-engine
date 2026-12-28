import { afterEach, describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { cleanup, render } from 'vitest-browser-react';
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
afterEach(async () => {
  await cleanup();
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

      if (layout === 'automatic') await mount(<Dashboard dataSource={source} dashboardId="orders" />);
      if (layout === 'custom children') await mount(<Dashboard dataSource={source} dashboardId="orders">{children}</Dashboard>);
      if (layout === 'root with toolbar') await mount(<Dashboard.Root dataSource={source} dashboardId="orders">{children}</Dashboard.Root>);
      if (layout === 'root without toolbar') await mount(<Dashboard.Root dataSource={source} dashboardId="orders"><Dashboard.Features /><Dashboard.Table /></Dashboard.Root>);
      if (layout === 'root without table') await mount(<Dashboard.Root dataSource={source} dashboardId="orders"><Dashboard.Features /><p>Custom presentation</p></Dashboard.Root>);

      const button = page.getByRole('button', { name: 'Reload' });
      expect(button.element().closest('[data-slot="dashboard-control"]')).not.toBeNull();
      expect(button.elements()).toHaveLength(1);
      await expect.element(button).toBeDisabled();

      pending.resolve(snapshot);
      await expect.element(button).toBeEnabled();
      await button.click();

      await expect.poll(() => source.getDashboard).toHaveBeenCalledTimes(2);
      expect(button.elements()).toHaveLength(1);
    },
  );

  it.each(['custom children', 'root without features', 'root without children'])(
    'does not render reload in %s', async layout => {
      const source: DashboardDataSource = {
        cacheIdentity: layout,
        getDashboard: vi.fn().mockResolvedValue(snapshot),
      };

      if (layout === 'custom children') await mount(<Dashboard dataSource={source} dashboardId="orders"><Dashboard.Table /></Dashboard>);
      if (layout === 'root without features') await mount(<Dashboard.Root dataSource={source} dashboardId="orders"><Dashboard.Table /></Dashboard.Root>);
      if (layout === 'root without children') await mount(<Dashboard.Root dataSource={source} dashboardId="orders" />);

      await expect.poll(() => source.getDashboard).toHaveBeenCalledTimes(1);
      await expect.element(page.getByRole('button', { name: 'Reload' })).not.toBeInTheDocument();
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
    await mount(<Dashboard.Root dataSource={source} dashboardId="orders" >
      <Dashboard.Features />
      <Dashboard.Table><Dashboard.Footer data-testid="totals" /></Dashboard.Table>
    </Dashboard.Root>);
    await expect.element(page.getByText('Acme Ltd.')).toBeVisible();
    const button = page.getByRole('button', { name: 'Reload' });

    await button.click();
    await expect.element(button).toBeDisabled();
    // A native click on a disabled button must not enqueue another request.
    (button.element() as HTMLButtonElement).click();

    await expect.element(button).toHaveAttribute('type', 'button');
    await expect.element(button).toHaveAttribute('aria-busy', 'true');
    expect(source.getDashboard).toHaveBeenCalledTimes(2);
    await expect.element(page.getByText('Acme Ltd.')).toBeVisible();
    await expect.element(page.getByTestId('totals').getByText('$450.50')).toBeVisible();

    refresh.resolve(updatedSnapshot);

    await expect.element(page.getByText('Updated company')).toBeVisible();
    await expect.element(button).toBeEnabled();
    await expect.element(button).toHaveAttribute('aria-busy', 'false');
    expect(page.getByRole('columnheader').elements().map(cell => cell.textContent)).toEqual(['Updated amount', 'Updated customer']);
    expect(page.getByRole('row').elements()[1]?.getAttribute('data-row-id')).toBe('2000');
    await expect.element(page.getByTestId('totals').getByText('Updated totals')).toBeVisible();
    await expect.element(page.getByText('Acme Ltd.')).not.toBeInTheDocument();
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

    await mount(<Dashboard dataSource={source} dashboardId="orders" slots={{
      Loading: CustomLoading, Empty: CustomEmpty, Error: CustomError,
    }} />);

    await expect.element(page.getByText('Custom loading')).toBeVisible();
    const button = page.getByRole('button', { name: 'Reload' });

    initial.resolve({ ...snapshot, rows: [] });
    await expect.element(page.getByText('Custom empty')).toBeVisible();
    await button.click();

    await expect.element(page.getByText('Initial reload failed')).toBeVisible();
    await expect.element(button).toBeEnabled();

    await button.click();

    await expect.element(page.getByText('Acme Ltd.')).toBeVisible();

    await button.click();
    await expect.element(button).toBeDisabled();
    failedRefresh.reject(new Error('Background reload failed'));

    await expect.element(page.getByText('Background reload failed')).toBeVisible();

    await button.click();

    await expect.element(page.getByText('Acme Ltd.')).toBeVisible();
    expect(source.getDashboard).toHaveBeenCalledTimes(5);
    await expect.element(button).toBeEnabled();
    expect(button.elements()).toHaveLength(1);
  });

  it('refetches only the current dashboard and source scope after props change', async () => {
    const first: DashboardDataSource = { cacheIdentity: 'first', getDashboard: vi.fn().mockResolvedValue(snapshot) };
    const second: DashboardDataSource = { cacheIdentity: 'second', getDashboard: vi.fn().mockResolvedValue(snapshot) };
    const view = await mount(<>
      <section aria-label="target"><Dashboard dataSource={first} dashboardId="orders" /></section>
      <section aria-label="unrelated"><Dashboard dataSource={first} dashboardId="unrelated" /></section>
    </>);
    await expect.poll(() => page.getByRole('table').elements()).toHaveLength(2);

    await view.rerender(<QueryClientProvider client={clients[0]!}>
      <section aria-label="target"><Dashboard dataSource={second} dashboardId="new-orders" /></section>
      <section aria-label="unrelated"><Dashboard dataSource={first} dashboardId="unrelated" /></section>
    </QueryClientProvider>);
    const button = page.getByRole('region', { name: 'target' }).getByRole('button', { name: 'Reload' });
    await expect.element(button).toBeEnabled();
    await button.click();

    await expect.poll(() => second.getDashboard).toHaveBeenCalledTimes(2);
    expect(first.getDashboard).toHaveBeenCalledTimes(2);
    expect(second.getDashboard).toHaveBeenLastCalledWith('new-orders', {}, expect.any(AbortSignal));
  });

  it('shares refresh state and results between observers of the same query without duplicate requests', async () => {
    const refresh = deferredSnapshot();
    const source: DashboardDataSource = {
      cacheIdentity: 'shared-reload',
      getDashboard: vi.fn().mockResolvedValueOnce(snapshot).mockReturnValueOnce(refresh.promise),
    };
    await mount(<>
      <Dashboard dataSource={source} dashboardId="orders" />
      <Dashboard.Root dataSource={source} dashboardId="orders"><Dashboard.Features /><Dashboard.Table /></Dashboard.Root>
    </>);
    await expect.poll(() => page.getByRole('table').elements()).toHaveLength(2);
    const buttons = page.getByRole('button', { name: 'Reload' });

    await buttons.nth(0).click();

    await expect.element(buttons.nth(0)).toBeDisabled();
    await expect.element(buttons.nth(1)).toBeDisabled();

    (buttons.nth(1).element() as HTMLButtonElement).click();
    refresh.resolve({ ...snapshot, rows: [] });

    await expect.poll(() => page.getByText('No records to display.').elements()).toHaveLength(2);
    expect(source.getDashboard).toHaveBeenCalledTimes(2);
    await expect.element(buttons.nth(0)).toBeEnabled();
    await expect.element(buttons.nth(1)).toBeEnabled();
  });

  it('supports query-independent reload presentation and does not submit a surrounding form', async () => {
    const onReload = vi.fn();
    const onSubmit = vi.fn(event => event.preventDefault());
    const view = await render(<form onSubmit={onSubmit}><ReloadButton isFetching={false} onReload={onReload} /></form>);
    const button = page.getByRole('button', { name: 'Reload' });

    await button.click();
    await view.rerender(<form onSubmit={onSubmit}><ReloadButton isFetching={true} onReload={onReload} /></form>);
    (button.element() as HTMLButtonElement).click();

    expect(onReload).toHaveBeenCalledTimes(1);
    expect(onSubmit).not.toHaveBeenCalled();
    await expect.element(button).toBeDisabled();
    await expect.element(button).toHaveAttribute('aria-busy', 'true');
  });
});
