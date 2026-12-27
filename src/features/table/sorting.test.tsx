import { afterEach, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { cleanup, render } from 'vitest-browser-react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Dashboard, type DashboardSnapshot } from '../../index';
import { memorySource, snapshot } from '../../utils/fixtures/dashboard.fixture';

const data: DashboardSnapshot = {
  ...snapshot,
  schema: { ...snapshot.schema, filterColumns: ['customer'] },
  rows: [
    { ...snapshot.rows[0]!, id: 'z', 'customer.name': 'zebra', amount: 2 },
    { ...snapshot.rows[0]!, id: 'a', 'customer.name': 'Alpha', amount: 100 },
    { ...snapshot.rows[0]!, id: 'b', 'customer.name': 'beta', amount: 10 },
    { ...snapshot.rows[0]!, id: 'a2', 'customer.name': 'alpha', amount: 10 },
  ],
  aggregates: { customer: 'Server totals', amount: 987654 },
};
const clients: QueryClient[] = [];
function mount(isComposed: boolean, isVirtualized = false, sourceData = data) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  clients.push(client);
  const source = memorySource(sourceData);
  return render(<QueryClientProvider client={client}>
    {isComposed ? <Dashboard.Root dataSource={source} dashboardId="orders" isRowActionsEnabled>
      <Dashboard.Toolbar />
      <Dashboard.Table virtualization={isVirtualized ? { heightPx: 180, estimateRowHeightPx: 30 } : false}>
        <Dashboard.Footer />
      </Dashboard.Table>
    </Dashboard.Root> : <Dashboard dataSource={source} dashboardId="orders" isRowActionsEnabled />}
  </QueryClientProvider>);
}
function rowIds() {
  return Array.from(document.querySelectorAll('tbody tr[data-row-id]'), row => row.getAttribute('data-row-id'));
}
afterEach(async () => {
  await cleanup();
  clients.splice(0).forEach(client => client.clear());
});

describe('native single-column display sorting', () => {
  it.each([false, true])('cycles text sorting and restores untouched server order (composed: %j)', async isComposed => {
    const originalRows = structuredClone(data.rows);
    await mount(isComposed);
    await expect.poll(rowIds).toEqual(['z', 'a', 'b', 'a2']);
    const customer = page.getByRole('button', { name: 'Customer', exact: true });
    const header = page.getByRole('columnheader', { name: 'Customer', exact: true });

    await customer.click();

    await expect.poll(rowIds).toEqual(['a', 'a2', 'b', 'z']);
    await expect.element(header).toHaveAttribute('aria-sort', 'ascending');
    expect(customer.element().querySelectorAll('path')).toHaveLength(1);
    expect(customer.element().querySelector('path')?.getAttribute('d')).toBe('M4 13V3m-3 3 3-3 3 3');

    await customer.click();

    await expect.poll(rowIds).toEqual(['z', 'b', 'a', 'a2']);
    await expect.element(header).toHaveAttribute('aria-sort', 'descending');
    expect(customer.element().querySelectorAll('path')).toHaveLength(1);
    expect(customer.element().querySelector('path')?.getAttribute('d')).toBe('M12 3v10m-3-3 3 3 3-3');

    await customer.click();

    await expect.poll(rowIds).toEqual(['z', 'a', 'b', 'a2']);
    await expect.element(header).toHaveAttribute('aria-sort', 'none');
    expect(data.rows).toEqual(originalRows);
    expect(Array.from(document.querySelectorAll('thead th button'), button => button.textContent))
      .toEqual(['Customer', 'Amount', 'Rate', 'Created', 'Status']);
    expect(document.querySelector('thead th')?.getAttribute('aria-sort')).toBeNull();
    expect(document.querySelector('thead th')?.querySelector('button')).toBeNull();
  });


  it('preserves selected row identity, filtering, and supplied aggregates', async () => {
    await mount(true);
    await expect.poll(rowIds).toHaveLength(4);
    const selectedCheckbox = document.querySelector('tr[data-row-id="z"] input') as HTMLInputElement;
    selectedCheckbox.click();

    await page.getByRole('button', { name: 'Customer', exact: true }).click();

    await expect.poll(rowIds).toEqual(['a', 'a2', 'b', 'z']);
    expect(document.querySelector('tr[data-row-id="z"] input')).toBe(selectedCheckbox);
    expect(selectedCheckbox.checked).toBe(true);
    expect(document.querySelector('tfoot')?.textContent).toContain('Server totals');
    const footerText = document.querySelector('tfoot')?.textContent;

    await page.getByRole('searchbox').fill('alpha');

    await expect.poll(rowIds).toEqual(['a', 'a2']);
    expect(document.querySelector('tfoot')?.textContent).toBe(footerText);

    await page.getByRole('searchbox').fill('');

    await expect.poll(rowIds).toEqual(['a', 'a2', 'b', 'z']);
    expect((document.querySelector('tr[data-row-id="z"] input') as HTMLInputElement).checked).toBe(true);
  });

  it('retains the active sort across snapshot updates and restores the new server order', async () => {
    await mount(true);
    await expect.poll(rowIds).toHaveLength(4);
    await page.getByRole('button', { name: 'Amount', exact: true }).click();
    const client = clients[0]!;
    const query = client.getQueryCache().getAll()[0]!;
    const next = { ...data, rows: [data.rows[1]!, data.rows[0]!, data.rows[2]!] };

    client.setQueryData(query.queryKey, next);

    await expect.poll(rowIds).toEqual(['z', 'b', 'a']);
    await expect.element(page.getByRole('columnheader', { name: 'Amount', exact: true })).toHaveAttribute('aria-sort', 'ascending');

    await page.getByRole('button', { name: 'Amount', exact: true }).click();
    await page.getByRole('button', { name: 'Amount', exact: true }).click();

    await expect.poll(rowIds).toEqual(['a', 'z', 'b']);
  });

  it('sorts the full snapshot before virtualizing and returns to server order', async () => {
    const sourceData = {
      ...data,
      rows: Array.from({ length: 100 }, (_, index) => ({
        ...data.rows[0]!, id: `row-${index}`, amount: 100 - index,
      })),
    };
    await mount(true, true, sourceData);
    await expect.poll(() => rowIds()[0]).toBe('row-0');

    await page.getByRole('button', { name: 'Amount', exact: true }).click();

    await expect.poll(() => rowIds()[0]).toBe('row-99');
    expect(rowIds().length).toBeLessThan(100);

    await page.getByRole('button', { name: 'Amount', exact: true }).click();
    await page.getByRole('button', { name: 'Amount', exact: true }).click();

    await expect.poll(() => rowIds()[0]).toBe('row-0');
    expect(sourceData.rows[0]?.id).toBe('row-0');
  });
});
