import { afterEach, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { cleanup, render } from 'vitest-browser-react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Dashboard, type DashboardDataSource, type DashboardSnapshot } from '../index';
import { snapshot } from '../utils/fixtures/dashboard.fixture';

let client: QueryClient | undefined;
afterEach(async () => {
  await cleanup();
  client?.clear();
});

it('shows decorative, reduced-motion-aware spinners during initial loading and reload only', async () => {
  let resolveRequest: ((value: DashboardSnapshot) => void) | undefined;
  const source: DashboardDataSource = {
    cacheIdentity: 'loading-spinner',
    getDashboard: () => new Promise(resolve => { resolveRequest = resolve; }),
  };
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

  await render(<QueryClientProvider client={client}><Dashboard dataSource={source} dashboardId="orders" /></QueryClientProvider>);

  const loading = page.getByRole('status');
  const reload = page.getByRole('button', { name: 'Reload' });
  expect(loading.element().textContent).toContain('Loading dashboard');
  expect(loading.element().querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  expect(loading.element().querySelector('svg')?.classList.contains('motion-safe:animate-spin')).toBe(true);
  expect(reload.element().querySelector('svg')).not.toBeNull();
  await expect.element(reload).toHaveAttribute('aria-busy', 'true');

  resolveRequest!(snapshot);

  await expect.element(page.getByRole('table')).toBeVisible();
  await expect.element(loading).not.toBeInTheDocument();
  expect(reload.element().querySelector('svg')).toBeNull();

  await reload.click();

  expect(reload.element().querySelector('svg')).not.toBeNull();
  await expect.element(reload).toHaveAttribute('aria-busy', 'true');
  await expect.element(reload).toBeDisabled();
  await expect.element(page.getByRole('table')).toBeVisible();

  resolveRequest!(snapshot);

  await expect.element(reload).toHaveAttribute('aria-busy', 'false');
  expect(reload.element().querySelector('svg')).toBeNull();
  await expect.element(reload).toBeEnabled();
});

it.each(['automatic', 'composed'])('dims the %s table only while reloading, including its footer', async mode => {
  let resolveRequest: ((value: DashboardSnapshot) => void) | undefined;
  const source: DashboardDataSource = {
    cacheIdentity: `reload-overlay-${mode}`,
    getDashboard: () => new Promise(resolve => { resolveRequest = resolve; }),
  };
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

  const view = await render(<QueryClientProvider client={client}>
    {mode === 'automatic' ? <Dashboard dataSource={source} dashboardId="orders" /> :
      <Dashboard.Root dataSource={source} dashboardId="orders">
        <Dashboard.Features />
        <Dashboard.Table><Dashboard.Footer /></Dashboard.Table>
      </Dashboard.Root>}
  </QueryClientProvider>);

  expect(view.container.querySelector('[data-slot="reload-overlay"]')).toBeNull();

  resolveRequest!({ ...snapshot, aggregates: { customer: 'Totals' } });

  const table = page.getByRole('table');
  await expect.element(table).toHaveAttribute('aria-busy', 'false');
  expect(view.container.querySelector('[data-slot="reload-overlay"]')).toBeNull();

  await page.getByRole('button', { name: 'Reload' }).click();

  await expect.element(table).toHaveAttribute('aria-busy', 'true');
  const overlay = view.container.querySelector<HTMLElement>('[data-slot="reload-overlay"]')!;
  expect(overlay.getAttribute('aria-hidden')).toBe('true');
  expect(overlay.classList.contains('absolute')).toBe(true);
  expect(overlay.classList.contains('inset-0')).toBe(true);
  expect(overlay.classList.contains('bg-white/60')).toBe(true);
  await expect.element(page.getByText('Acme Ltd.')).toBeVisible();
  if (mode === 'composed') expect(page.getByText('Totals').element().closest('tfoot')).not.toBeNull();

  resolveRequest!(snapshot);

  await expect.element(table).toHaveAttribute('aria-busy', 'false');
  expect(view.container.querySelector('[data-slot="reload-overlay"]')).toBeNull();
});

it('makes table controls inert during reload and restores interaction afterwards', async () => {
  let resolveRequest: ((value: DashboardSnapshot) => void) | undefined;
  const source: DashboardDataSource = {
    cacheIdentity: 'inert-reload',
    getDashboard: () => new Promise(resolve => { resolveRequest = resolve; }),
  };
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

  await render(<QueryClientProvider client={client}>
    <Dashboard.Root dataSource={source} dashboardId="orders" isRowActionsEnabled>
      <Dashboard.Features />
      <button type="button">Before table</button>
      <Dashboard.Table />
      <button type="button">After table</button>
    </Dashboard.Root>
  </QueryClientProvider>);
  resolveRequest!(snapshot);
  const first = page.getByRole('checkbox', { name: 'Select row 1002' });
  const second = page.getByRole('checkbox', { name: 'Select row 1001' });
  await first.click();

  await expect.element(first).toBeChecked();

  // Inert descendants leave the accessibility tree, so retain the actual controls.
  const firstInput = first.element() as HTMLInputElement;
  const secondInput = second.element() as HTMLInputElement;

  await page.getByRole('button', { name: 'Reload' }).click();

  expect(firstInput.closest('[inert]')).not.toBeNull();
  secondInput.focus();
  expect(document.activeElement).not.toBe(secondInput);
  await page.getByRole('button', { name: 'Before table' }).click();
  await userEvent.tab();
  await expect.element(page.getByRole('button', { name: 'After table' })).toHaveFocus();
  expect(firstInput.checked).toBe(true);
  expect(secondInput.checked).toBe(false);

  resolveRequest!(snapshot);
  await expect.element(page.getByRole('table')).toHaveAttribute('aria-busy', 'false');
  await second.click();

  expect(firstInput.closest('[inert]')).toBeNull();
  await expect.element(second).toBeChecked();
  await expect.element(first).toBeChecked();
});
