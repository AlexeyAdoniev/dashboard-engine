import { afterEach, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { cleanup, render } from 'vitest-browser-react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Dashboard, DashboardActionBar } from '../../index';
import { memorySource } from '../../utils/fixtures/dashboard.fixture';

const clients: QueryClient[] = [];
afterEach(async () => {
  await cleanup();
  clients.splice(0).forEach(client => client.clear());
});

async function mount(isAutomatic: boolean) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  clients.push(client);
  const source = memorySource();
  return render(<QueryClientProvider client={client}>
    {isAutomatic ? <Dashboard dataSource={source} dashboardId="orders" isRowActionsEnabled />
      : <Dashboard.Root dataSource={source} dashboardId="orders" isRowActionsEnabled>
        <DashboardActionBar data-testid="action-bar">
          <Dashboard.RowActions />
          <Dashboard.Features canAddEntity />
        </DashboardActionBar>
        <Dashboard.Table />
      </Dashboard.Root>}
  </QueryClientProvider>);
}

describe('shared action layout', () => {
  for (const isAutomatic of [true, false]) {
    it(`reserves space across selection changes in the ${isAutomatic ? 'automatic' : 'composed'} layout`, async () => {
      await mount(isAutomatic);
      await expect.element(page.getByRole('table')).toBeVisible();
      const table = page.getByRole('table').element();
      const initialTopPx = table.getBoundingClientRect().top;
      const bar = document.querySelector('[data-slot="dashboard-action-bar"]')!;
      const initialHeightPx = bar.getBoundingClientRect().height;

      await page.getByLabelText('Select row 1002', { exact: true }).click();

      await expect.element(page.getByRole('button', { name: 'Edit', exact: true })).toBeVisible();
      expect(initialHeightPx).toBe(64);
      expect(bar.getBoundingClientRect().height).toBe(initialHeightPx);
      expect(table.getBoundingClientRect().top).toBe(initialTopPx);
      const actions = page.getByRole('group', { name: 'Row actions' }).element();
      expect(getComputedStyle(actions).paddingTop).toBe('0px');
      expect(getComputedStyle(actions).borderBottomWidth).toBe('0px');
      if (!isAutomatic) {
        const control = page.getByRole('button', { name: 'New entity' }).element();
        expect(actions.getBoundingClientRect().right).toBeLessThanOrEqual(control.getBoundingClientRect().left);
        expect(control.getBoundingClientRect().right).toBeLessThanOrEqual(bar.getBoundingClientRect().right);
      }

      await page.getByLabelText('Select row 1002', { exact: true }).click();

      await expect.element(page.getByRole('group', { name: 'Row actions' })).not.toBeInTheDocument();
      expect(table.getBoundingClientRect().top).toBe(initialTopPx);
      expect(bar.getBoundingClientRect().height).toBe(initialHeightPx);
    });
  }

  it('keeps a fixed height and native controls when content overflows', async () => {
    await render(<Dashboard.ActionBar style={{ width: 160 }} data-testid="action-bar">
      <div role="group" aria-label="Example actions"><button type="button">A long action label</button></div>
      <div data-slot="dashboard-control"><button type="button">Another long control label</button></div>
    </Dashboard.ActionBar>);

    const bar = page.getByTestId('action-bar').element();

    expect(bar.getBoundingClientRect().height).toBe(64);
    expect(bar.scrollWidth).toBeGreaterThan(bar.clientWidth);
    expect(getComputedStyle(bar).overflowX).toBe('auto');
    await expect.element(page.getByRole('button', { name: 'A long action label' })).toHaveAttribute('type', 'button');
  });
});
