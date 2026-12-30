import { afterEach, describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { cleanup, render } from 'vitest-browser-react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { Dashboard, dashboardRequestQueryKey, type DashboardDataSource } from '../../index';
import { memorySource, snapshot } from '../../utils/fixtures/dashboard.fixture';

const clients: QueryClient[] = [];
function pageSource(totalRowCount = 151) {
  const getDashboard = vi.fn<DashboardDataSource['getDashboard']>(async (_id, request) => {
    const pagination = request.pagination;
    if (!pagination) throw new Error('Expected page request');
    const start = pagination.pageIndex * pagination.pageSize;
    return {
      ...snapshot,
      schema: { ...snapshot.schema, filterColumns: ['customer'] },
      rows: Array.from({ length: Math.max(0, Math.min(pagination.pageSize, totalRowCount - start)) }, (_, index) => ({
        ...snapshot.rows[0]!, id: start + index, 'customer.name': `Customer ${start + index}`,
      })),
      pagination: { ...pagination, totalRowCount },
    };
  });
  const source: DashboardDataSource = { cacheIdentity: 'page-sizes', pagination: { mode: 'page' }, getDashboard };
  return { source, getDashboard };
}
function mount(children: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  clients.push(client);
  return render(<QueryClientProvider client={client}>{children}</QueryClientProvider>);
}
const pager = () => page.getByRole('navigation', { name: 'Pagination' });
const selector = () => pager().getByRole('combobox', { name: 'Rows per page' });
const status = () => pager().getByRole('status');
const ids = () => Array.from(document.querySelectorAll('tbody tr[data-row-id]'), row => row.getAttribute('data-row-id'));
afterEach(async () => {
  await cleanup();
  clients.splice(0).forEach(client => client.clear());
});

describe('page size selection', () => {
  it('offers 25/50/100 and switches to the first page atomically (composed=%s)', async () => {
    const { source, getDashboard } = pageSource();
    await mount(<Dashboard.Root dataSource={source} dashboardId="orders">
      <Dashboard.Table /><Dashboard.Pagination />
    </Dashboard.Root>);
    await expect.element(selector()).toHaveValue('25');
    expect(selector().getByRole('option').elements().map(option => (option as HTMLOptionElement).value)).toEqual(['25', '50', '100']);
    await pager().getByRole('button', { name: 'Last', exact: true }).click();
    await expect.element(status()).toMatchTextContent('Page 7 of 7');

    await selector().selectOptions('50');

    await expect.element(status()).toMatchTextContent('Page 1 of 4 · 151 results');
    await expect.poll(ids).toHaveLength(50);
    expect(getDashboard.mock.calls.at(-1)?.[1]).toEqual({ pagination: { mode: 'page', pageIndex: 0, pageSize: 50 } });
    expect(getDashboard).toHaveBeenCalledTimes(3);

    await selector().selectOptions('100');

    await expect.element(status()).toMatchTextContent('Page 1 of 2 · 151 results');
    await expect.poll(ids).toHaveLength(100);
    expect(ids()[0]).toBe('0');
    expect(getDashboard.mock.calls.at(-1)?.[1]).toEqual({ pagination: { mode: 'page', pageIndex: 0, pageSize: 100 } });
    expect(getDashboard).toHaveBeenCalledTimes(4);
  });

  it('does not invalidate cached sizes or request/reset an unchanged size', async () => {
    const { source, getDashboard } = pageSource();
    await mount(<Dashboard dataSource={source} dashboardId="orders" />);
    await expect.element(status()).toMatchTextContent('Page 1 of 7');
    await pager().getByRole('button', { name: 'Next', exact: true }).click();
    await expect.element(status()).toMatchTextContent('Page 2 of 7');

    await selector().selectOptions('25');

    await expect.element(status()).toMatchTextContent('Page 2 of 7');
    expect(getDashboard).toHaveBeenCalledTimes(2);

    await selector().selectOptions('50');
    await expect.element(status()).toMatchTextContent('Page 1 of 4');
    await selector().selectOptions('25');

    await expect.element(status()).toMatchTextContent('Page 1 of 7');
    await expect.poll(ids).toHaveLength(25);
    expect(getDashboard).toHaveBeenCalledTimes(3);
    for (const pageSize of [25, 50]) {
      const key = dashboardRequestQueryKey(source, 'orders', { pagination: { mode: 'page', pageIndex: 0, pageSize } });
      expect(clients[0]!.getQueryState(key)?.isInvalidated).toBe(false);
      expect(clients[0]!.getQueryData(key)).toBeDefined();
    }
  });

  it('clears selection and scroll even when the new size is cached (virtualized=%s)', async () => {
    const { source } = pageSource();
    await mount(<Dashboard.Root dataSource={source} dashboardId="orders" isRowActionsEnabled>
      <Dashboard.RowActions /><Dashboard.Table heightPx={180} /><Dashboard.Pagination />
    </Dashboard.Root>);
    await expect.element(selector()).toHaveValue('25');
    await selector().selectOptions('50');
    await expect.element(status()).toMatchTextContent('Page 1 of 4');
    await selector().selectOptions('25');
    await expect.element(status()).toMatchTextContent('Page 1 of 7');
    page.getByRole('region').element().scrollTop = 300;
    await expect.poll(() => page.getByRole('region').element().scrollTop).toBeGreaterThan(0);
    await page.getByRole('rowgroup').nth(1).getByRole('checkbox').first().click();
    await expect.element(page.getByRole('button', { name: 'Edit', exact: true })).toBeVisible();

    await selector().selectOptions('50');

    await expect.element(status()).toMatchTextContent('Page 1 of 4');
    await expect.element(page.getByRole('button', { name: 'Edit', exact: true })).not.toBeInTheDocument();
    await expect.poll(() => page.getByRole('region').element().scrollTop).toBe(0);
    expect(page.getByRole('checkbox').elements().every(element => !(element as HTMLInputElement).checked)).toBe(true);
  });

  it.each(['dashboard', 'identity', 'mode', 'remount'])('resets size and index when changing %s', async change => {
    const { source, getDashboard } = pageSource();
    const view = await mount(<Dashboard dataSource={source} dashboardId="orders" />);
    await expect.element(selector()).toHaveValue('25');
    await selector().selectOptions('100');
    await expect.element(status()).toMatchTextContent('Page 1 of 2');
    await pager().getByRole('button', { name: 'Next', exact: true }).click();
    await expect.element(status()).toMatchTextContent('Page 2 of 2');
    const client = clients[0]!;
    if (change === 'mode') {
      await view.rerender(<QueryClientProvider client={client}>
        <Dashboard dataSource={memorySource(snapshot, source.cacheIdentity)} dashboardId="orders" />
      </QueryClientProvider>);
      await expect.element(selector()).not.toBeInTheDocument();
    }

    await view.rerender(<QueryClientProvider client={client}>
      <Dashboard key={change === 'remount' ? 'new-root' : undefined}
        dataSource={change === 'identity' ? { ...source, cacheIdentity: 'other' } : source}
        dashboardId={change === 'dashboard' ? 'another' : 'orders'} />
    </QueryClientProvider>);

    await expect.element(selector()).toHaveValue('25');
    await expect.element(status()).toMatchTextContent('Page 1 of 7');
    if (change === 'identity' || change === 'dashboard') {
      expect(getDashboard.mock.calls.at(-1)?.[1]).toEqual({ pagination: { mode: 'page', pageIndex: 0, pageSize: 25 } });
    }
  });

  it('disables size changes during loading and retains the selected size through errors and retry', async () => {
    const { source, getDashboard } = pageSource();
    let reject: ((error: unknown) => void) | undefined;
    await mount(<Dashboard dataSource={source} dashboardId="orders" isRowActionsEnabled />);
    await expect.element(selector()).toHaveValue('25');
    await page.getByRole('checkbox').first().click();
    getDashboard.mockImplementationOnce(() => new Promise((_resolve, rejectRequest) => { reject = rejectRequest; }));

    await selector().selectOptions('100');

    await expect.element(selector()).toHaveValue('100');
    await expect.element(selector()).toBeDisabled();
    await expect.element(status()).toMatchTextContent('Loading page');
    await expect.element(page.getByRole('table')).not.toBeInTheDocument();
    await expect.element(page.getByRole('button', { name: 'Edit', exact: true })).not.toBeInTheDocument();

    reject!(new Error('Size request failed'));

    await expect.element(page.getByRole('alert')).toMatchTextContent('Size request failed');
    await expect.element(selector()).toHaveValue('100');
    await expect.element(selector()).toBeEnabled();

    await page.getByRole('button', { name: 'Retry', exact: true }).click();

    await expect.poll(ids).toHaveLength(100);
    expect(getDashboard.mock.calls.at(-1)?.[1]).toEqual({ pagination: { mode: 'page', pageIndex: 0, pageSize: 100 } });
  });

});
