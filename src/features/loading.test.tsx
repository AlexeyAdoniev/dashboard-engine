import { afterEach, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Dashboard, type DashboardDataSource, type DashboardSnapshot } from '../index';
import { snapshot } from '../utils/fixtures/dashboard.fixture';

let client: QueryClient | undefined;
afterEach(() => {
  cleanup();
  client?.clear();
});

it('shows decorative, reduced-motion-aware spinners during initial loading and reload only', async () => {
  let resolveRequest: ((value: DashboardSnapshot) => void) | undefined;
  const source: DashboardDataSource = {
    cacheIdentity: 'loading-spinner',
    getDashboard: () => new Promise(resolve => { resolveRequest = resolve; }),
  };
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

  render(<QueryClientProvider client={client}><Dashboard dataSource={source} dashboardId="orders" /></QueryClientProvider>);

  const loading = screen.getByRole('status');
  const reload = screen.getByRole('button', { name: 'Reload' });
  expect(loading.textContent).toContain('Loading dashboard');
  expect(loading.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  expect(loading.querySelector('svg')?.classList.contains('motion-safe:animate-spin')).toBe(true);
  expect(reload.querySelector('svg')).not.toBeNull();
  expect(reload.getAttribute('aria-busy')).toBe('true');

  resolveRequest!(snapshot);
  await screen.findByRole('table');

  expect(screen.queryByRole('status')).toBeNull();
  expect(reload.querySelector('svg')).toBeNull();

  fireEvent.click(reload);

  await waitFor(() => expect(reload.querySelector('svg')).not.toBeNull());
  expect(reload.getAttribute('aria-busy')).toBe('true');
  expect((reload as HTMLButtonElement).disabled).toBe(true);
  expect(screen.getByRole('table')).toBeTruthy();

  resolveRequest!(snapshot);

  await waitFor(() => expect(reload.querySelector('svg')).toBeNull());
  expect(reload.getAttribute('aria-busy')).toBe('false');
  expect((reload as HTMLButtonElement).disabled).toBe(false);
});

it.each(['automatic', 'composed'])('dims the %s table only while reloading, including its footer', async mode => {
  let resolveRequest: ((value: DashboardSnapshot) => void) | undefined;
  const source: DashboardDataSource = {
    cacheIdentity: `reload-overlay-${mode}`,
    getDashboard: () => new Promise(resolve => { resolveRequest = resolve; }),
  };
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const view = render(<QueryClientProvider client={client}>
    {mode === 'automatic' ? <Dashboard dataSource={source} dashboardId="orders" /> :
      <Dashboard.Root dataSource={source} dashboardId="orders">
        <Dashboard.Features />
        <Dashboard.Table><Dashboard.Footer /></Dashboard.Table>
      </Dashboard.Root>}
  </QueryClientProvider>);
  expect(view.container.querySelector('[data-slot="reload-overlay"]')).toBeNull();
  resolveRequest!({ ...snapshot, aggregates: { customer: 'Totals' } });
  const table = await screen.findByRole('table');
  expect(table.getAttribute('aria-busy')).toBe('false');
  expect(view.container.querySelector('[data-slot="reload-overlay"]')).toBeNull();

  fireEvent.click(screen.getByRole('button', { name: 'Reload' }));

  await waitFor(() => expect(table.getAttribute('aria-busy')).toBe('true'));
  const overlay = view.container.querySelector<HTMLElement>('[data-slot="reload-overlay"]')!;
  expect(overlay.getAttribute('aria-hidden')).toBe('true');
  expect(overlay.classList.contains('absolute')).toBe(true);
  expect(overlay.classList.contains('inset-0')).toBe(true);
  expect(overlay.classList.contains('bg-white/60')).toBe(true);
  expect(screen.getByText('Acme Ltd.')).toBeTruthy();
  if (mode === 'composed') expect(screen.getByText('Totals').closest('tfoot')).not.toBeNull();

  resolveRequest!(snapshot);

  await waitFor(() => expect(view.container.querySelector('[data-slot="reload-overlay"]')).toBeNull());
  expect(table.getAttribute('aria-busy')).toBe('false');
});

it('makes table controls inert during reload and restores interaction afterwards', async () => {
  let resolveRequest: ((value: DashboardSnapshot) => void) | undefined;
  const source: DashboardDataSource = {
    cacheIdentity: 'inert-reload',
    getDashboard: () => new Promise(resolve => { resolveRequest = resolve; }),
  };
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}>
    <Dashboard.Root dataSource={source} dashboardId="orders" isRowActionsEnabled>
      <Dashboard.Features />
      <button type="button">Before table</button>
      <Dashboard.Table />
      <button type="button">After table</button>
    </Dashboard.Root>
  </QueryClientProvider>);
  resolveRequest!(snapshot);
  const first = await screen.findByRole('checkbox', { name: 'Select row 1002' }) as HTMLInputElement;
  const second = screen.getByRole('checkbox', { name: 'Select row 1001' }) as HTMLInputElement;
  await userEvent.click(first);
  expect(first.checked).toBe(true);

  fireEvent.click(screen.getByRole('button', { name: 'Reload' }));

  await waitFor(() => expect(first.closest('[inert]')).not.toBeNull());
  second.focus();
  expect(document.activeElement).not.toBe(second);
  await userEvent.click(screen.getByRole('button', { name: 'Before table' }));
  await userEvent.tab();
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'After table' }));
  expect(first.checked).toBe(true);
  expect(second.checked).toBe(false);

  resolveRequest!(snapshot);
  await waitFor(() => expect(first.closest('[inert]')).toBeNull());
  await userEvent.click(second);

  expect(second.checked).toBe(true);
  expect(first.checked).toBe(true);
});
