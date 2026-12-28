import { afterEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { cleanup, render } from 'vitest-browser-react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { Dashboard, dashboardQueryKey, dashboardRequestQueryKey, type DashboardDataSource, type DashboardRequest, type DashboardSnapshot } from '../../index';
import { memorySource, snapshot } from '../../utils/fixtures/dashboard.fixture';
import { useEntityMutation } from '../form/use-entity-mutation';
import { useDeleteRows } from '../actions/row-actions/use-delete-rows';

const clients: QueryClient[] = [];
function pageSource(totalRowCount = 61) {
  let total = totalRowCount;
  const getDashboard = vi.fn<DashboardDataSource['getDashboard']>(async (_id, request) => {
    if (request.pagination?.mode !== 'page') throw new Error('Expected page request');
    const { pageIndex, pageSize } = request.pagination;
    return {
      ...snapshot,
      schema: { ...snapshot.schema, filterColumns: ['customer'] },
      rows: Array.from({ length: Math.max(0, Math.min(pageSize, total - pageIndex * pageSize)) }, (_, index) => ({
        ...snapshot.rows[0]!, id: pageIndex * pageSize + index, 'customer.name': `Customer ${pageIndex * pageSize + index}`,
      })),
      aggregates: { amount: 12345 },
      pagination: { ...request.pagination, totalRowCount: total },
    };
  });
  const source: DashboardDataSource = { cacheIdentity: 'pages', pagination: { mode: 'page' }, getDashboard };
  return { source, getDashboard, setTotal: (value: number) => { total = value; } };
}
function mount(children: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  clients.push(client);
  return render(<QueryClientProvider client={client}>{children}</QueryClientProvider>);
}
const pager = () => page.getByRole('navigation', { name: 'Pagination' });
const status = () => pager().getByRole('status');
const ids = () => Array.from(document.querySelectorAll('tbody tr[data-row-id]'), row => row.getAttribute('data-row-id'));
afterEach(async () => {
  await cleanup();
  clients.splice(0).forEach(client => client.clear());
});

function SaveProbe({ isUpdate }: { isUpdate: boolean }) {
  const { mutation } = useEntityMutation(snapshot.schema, isUpdate ? snapshot.rows[0] : undefined, () => {});
  return <button type="button" onClick={() => mutation.mutate({ 'customer.name': 'Changed' })}>Mutate</button>;
}
function DeleteProbe({ isBulk }: { isBulk: boolean }) {
  const mutation = useDeleteRows(isBulk ? [0, 1] : [0]);
  return <button type="button" onClick={() => mutation.mutate()}>Mutate</button>;
}

describe('server pagination', () => {
  it.each([false, true])('shares navigation in automatic/composed layouts (composed=%s), without double slicing', async isComposed => {
    const { source, getDashboard } = pageSource();
    const layout = isComposed ? <Dashboard.Root dataSource={source} dashboardId="orders">
      <Dashboard.Table /><Dashboard.Pagination />
    </Dashboard.Root> : <Dashboard dataSource={source} dashboardId="orders" />;

    await mount(layout);

    await expect.element(status()).toMatchTextContent('Page 1 of 3 · 61 results');
    expect(getDashboard).toHaveBeenCalledWith('orders', { pagination: { mode: 'page', pageIndex: 0, pageSize: 25 } }, expect.any(AbortSignal));
    expect(ids()).toEqual(Array.from({ length: 25 }, (_, index) => String(index)));
    await expect.element(pager().getByRole('button', { name: 'First', exact: true })).toBeDisabled();

    await pager().getByRole('button', { name: 'Next', exact: true }).click();

    await expect.element(status()).toMatchTextContent(/Page 2 of 3/);
    await expect.poll(ids).toHaveLength(25);
    expect(ids()[0]).toBe('25');

    await pager().getByRole('button', { name: 'Last', exact: true }).click();

    await expect.element(status()).toMatchTextContent(/Page 3 of 3/);
    await expect.poll(ids).toHaveLength(11);
    await expect.element(pager().getByRole('button', { name: 'Next', exact: true })).toBeDisabled();

    await pager().getByRole('button', { name: 'Previous', exact: true }).click();
    await expect.element(status()).toMatchTextContent(/Page 2 of 3/);
    await pager().getByRole('button', { name: 'First', exact: true }).click();

    await expect.element(status()).toMatchTextContent(/Page 1 of 3/);
    expect(getDashboard).toHaveBeenCalledTimes(3);
  });

  it('supports keyboard navigation and polite announcements without moving focus', async () => {
    const { source } = pageSource();
    await mount(<Dashboard dataSource={source} dashboardId="orders" />);
    await expect.element(status()).toMatchTextContent('Page 1 of 3');
    const next = pager().getByRole('button', { name: 'Next', exact: true });
    (next.element() as HTMLButtonElement).focus();

    await userEvent.keyboard('{Enter}');

    await expect.element(status()).toMatchTextContent('Page 2 of 3');
    await expect.element(next).toHaveFocus();
    await expect.element(status()).toHaveAttribute('aria-live', 'polite');
    await expect.element(status()).toHaveAttribute('aria-atomic', 'true');
  });

  it.each([false, true])('deletes the last page authoritatively and corrects its bounds (bulk=%s)', async isBulk => {
    const { source, getDashboard, setTotal } = pageSource(isBulk ? 27 : 26);
    const deleteRow = vi.fn<NonNullable<DashboardDataSource['deleteRow']>>(async () => { setTotal(25); });
    const deleteBulk = vi.fn<NonNullable<DashboardDataSource['deleteBulk']>>(async () => { setTotal(25); });
    await mount(<Dashboard dataSource={{ ...source, deleteRow, deleteBulk }} dashboardId="orders" isRowActionsEnabled />);
    await expect.element(status()).toMatchTextContent('Page 1 of 2');
    await pager().getByRole('button', { name: 'Last', exact: true }).click();
    await expect.element(status()).toMatchTextContent('Page 2 of 2');
    await page.getByRole('checkbox', { name: 'Select row 25', exact: true }).click();
    if (isBulk) await page.getByRole('checkbox', { name: 'Select row 26', exact: true }).click();
    await page.getByRole('button', { name: 'Delete', exact: true }).click();

    await page.getByRole('button', { name: 'Confirm', exact: true }).click();

    await expect.element(status()).toMatchTextContent('Page 1 of 1 · 25 results');
    await expect.poll(ids).toHaveLength(25);
    await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
    expect(getDashboard).toHaveBeenCalledTimes(4);
    if (isBulk) expect(deleteBulk).toHaveBeenCalledWith('orders', [25, 26], expect.any(AbortSignal));
    else expect(deleteRow).toHaveBeenCalledWith('orders', 25, expect.any(AbortSignal));
    expect(page.getByRole('checkbox').elements().every(element => !(element as HTMLInputElement).checked)).toBe(true);
  });

  it.each([0, 1, 25])('disables navigation for %i results without Page 1 of 0', async total => {
    const { source } = pageSource(total);

    await mount(<Dashboard dataSource={source} dashboardId="orders" />);

    await expect.element(status()).toMatchTextContent(total === 0 ? '0 results' : `Page 1 of 1 · ${total} results`);
    for (const name of ['First', 'Previous', 'Next', 'Last']) {
      await expect.element(pager().getByRole('button', { name, exact: true })).toBeDisabled();
    }
    expect(status().element().textContent).not.toContain('Page 1 of 0');
  });

  it('keeps unpaginated sources complete with no navigation', async () => {
    const source = memorySource();
    const getDashboard = vi.fn(source.getDashboard);

    await mount(<Dashboard dataSource={{ ...source, getDashboard }} dashboardId="orders" />);

    await expect.element(page.getByRole('table')).toBeVisible();
    await expect.element(pager()).not.toBeInTheDocument();
    expect(ids()).toHaveLength(snapshot.rows.length);
    expect(getDashboard).toHaveBeenCalledWith('orders', {}, expect.any(AbortSignal));
  });

  it('filters and sorts only the loaded page, preserving totals, aggregates and navigation on no matches', async () => {
    const { source, getDashboard } = pageSource();
    await mount(<Dashboard.Root dataSource={source} dashboardId="orders">
      <Dashboard.Toolbar /><Dashboard.Table><Dashboard.Footer /></Dashboard.Table><Dashboard.Pagination />
    </Dashboard.Root>);
    await expect.element(status()).toMatchTextContent(/61 results/);

    await page.getByRole('button', { name: 'Customer', exact: true }).click();
    await page.getByRole('searchbox', { name: 'Filter this page' }).fill('no match');

    await expect.poll(ids).toEqual([]);
    await expect.element(status()).toMatchTextContent(/61 results/);
    await expect.element(page.getByRole('cell', { name: '$12,345.00' })).toBeVisible();
    expect(getDashboard).toHaveBeenCalledTimes(1);
    await expect.element(pager().getByRole('button', { name: 'Next', exact: true })).toBeEnabled();

    await pager().getByRole('button', { name: 'Next', exact: true }).click();

    await expect.element(status()).toMatchTextContent(/Page 2 of 3/);
    await expect.element(page.getByRole('searchbox')).toHaveValue('no match');
    await expect.element(page.getByRole('columnheader', { name: 'Customer', exact: true })).toHaveAttribute('aria-sort', 'ascending');
    await expect.poll(ids).toEqual([]);
  });

  it('clears selection and scroll on cached-page navigation', async () => {
    const { source } = pageSource();
    await mount(<Dashboard.Root dataSource={source} dashboardId="orders" isRowActionsEnabled>
      <Dashboard.RowActions /><Dashboard.Table heightPx={180} virtualization /><Dashboard.Pagination />
    </Dashboard.Root>);
    await expect.element(status()).toMatchTextContent(/Page 1 of 3/);
    await pager().getByRole('button', { name: 'Next', exact: true }).click();
    await expect.element(status()).toMatchTextContent(/Page 2 of 3/);
    const region = page.getByRole('region').element();
    region.scrollTop = 300;
    await expect.poll(() => region.scrollTop).toBeGreaterThan(0);
    await page.getByRole('checkbox').first().click();
    await expect.element(page.getByRole('button', { name: 'Edit', exact: true })).toBeVisible();

    await pager().getByRole('button', { name: 'First', exact: true }).click();

    await expect.element(status()).toMatchTextContent(/Page 1 of 3/);
    await expect.element(page.getByRole('button', { name: 'Edit', exact: true })).not.toBeInTheDocument();
    await expect.poll(() => page.getByRole('region').element().scrollTop).toBe(0);
    expect(page.getByRole('checkbox').elements().every(element => !(element as HTMLInputElement).checked)).toBe(true);
  });

  it('keeps navigation context during uncached loading/errors and retries the selected page', async () => {
    const { source, getDashboard } = pageSource();
    let reject: ((error: unknown) => void) | undefined;
    await mount(<Dashboard dataSource={source} dashboardId="orders" isRowActionsEnabled />);
    await expect.element(status()).toMatchTextContent(/Page 1 of 3/);
    clients[0]!.setQueryDefaults(dashboardQueryKey(source, 'orders'), { placeholderData: previous => previous });
    getDashboard.mockImplementationOnce(() => new Promise((_resolve, rejectRequest) => { reject = rejectRequest; }));
    await page.getByRole('checkbox').first().click();

    await pager().getByRole('button', { name: 'Next', exact: true }).click();

    await expect.element(status()).toMatchTextContent(/Loading page/);
    await expect.element(page.getByRole('table')).not.toBeInTheDocument();
    await expect.element(page.getByRole('button', { name: 'Edit', exact: true })).not.toBeInTheDocument();
    await expect.element(pager().getByRole('button', { name: 'Next', exact: true })).toBeDisabled();

    reject!('Page unavailable');

    await expect.element(page.getByRole('alert')).toMatchTextContent('Page unavailable');
    await expect.element(status()).toMatchTextContent(/Page 2 of 3/);
    await expect.element(pager().getByRole('button', { name: 'Previous', exact: true })).toBeEnabled();

    await page.getByRole('button', { name: 'Retry', exact: true }).click();

    await expect.poll(() => ids()[0]).toBe('25');
    expect(getDashboard.mock.calls.at(-1)?.[1]).toEqual({ pagination: { mode: 'page', pageIndex: 1, pageSize: 25 } });
  });

  it.each([26, 0])('corrects a shrinking last page to the valid page (total=%i), without loops', async total => {
    const { source, getDashboard, setTotal } = pageSource();
    await mount(<Dashboard dataSource={source} dashboardId="orders" />);
    await expect.element(status()).toMatchTextContent(/Page 1 of 3/);
    await pager().getByRole('button', { name: 'Last', exact: true }).click();
    await expect.element(status()).toMatchTextContent(/Page 3 of 3/);
    setTotal(total);

    await clients[0]!.invalidateQueries({ queryKey: dashboardQueryKey(source, 'orders') });

    await expect.element(status()).toMatchTextContent(total === 0 ? /0 results/ : /Page 2 of 2/);
    await expect.poll(() => getDashboard.mock.calls.length).toBe(4);
    expect(getDashboard.mock.calls.at(-1)?.[1].pagination).toEqual({ mode: 'page', pageIndex: total === 0 ? 0 : 1, pageSize: 25 });
  });

  it('separate Roots share identical requests but navigate independently', async () => {
    const { source, getDashboard } = pageSource();
    await mount(<>
      <section aria-label="One"><Dashboard dataSource={source} dashboardId="orders" /></section>
      <section aria-label="Two"><Dashboard dataSource={source} dashboardId="orders" /></section>
    </>);
    const one = page.getByRole('region', { name: 'One', exact: true });
    const two = page.getByRole('region', { name: 'Two', exact: true });
    await expect.element(one.getByRole('navigation').getByRole('status')).toMatchTextContent(/Page 1 of 3/);
    await expect.element(two.getByRole('navigation').getByRole('status')).toMatchTextContent(/Page 1 of 3/);
    expect(getDashboard).toHaveBeenCalledTimes(1);

    await one.getByRole('button', { name: 'Next', exact: true }).click();

    await expect.element(one.getByRole('navigation').getByRole('status')).toMatchTextContent(/Page 2 of 3/);
    await expect.element(two.getByRole('navigation').getByRole('status')).toMatchTextContent(/Page 1 of 3/);
    expect(getDashboard).toHaveBeenCalledTimes(2);
  });

  it('resets on dashboard/cache-identity/mode changes, not source object recreation', async () => {
    const { source, getDashboard } = pageSource();
    const view = await mount(<Dashboard dataSource={source} dashboardId="orders" />);
    await expect.element(status()).toMatchTextContent(/Page 1 of 3/);
    await pager().getByRole('button', { name: 'Next', exact: true }).click();
    await expect.element(status()).toMatchTextContent(/Page 2 of 3/);
    const rerender = (dataSource: DashboardDataSource, dashboardId = 'orders') => view.rerender(
      <QueryClientProvider client={clients[0]!}><Dashboard dataSource={dataSource} dashboardId={dashboardId} /></QueryClientProvider>);

    await rerender({ ...source });

    await expect.element(status()).toMatchTextContent(/Page 2 of 3/);
    expect(getDashboard).toHaveBeenCalledTimes(2);

    await rerender({ ...source, cacheIdentity: 'other' });

    await expect.element(status()).toMatchTextContent(/Page 1 of 3/);
    await pager().getByRole('button', { name: 'Next', exact: true }).click();
    await expect.element(status()).toMatchTextContent(/Page 2 of 3/);

    await rerender(source, 'another-dashboard');

    await expect.element(status()).toMatchTextContent(/Page 1 of 3/);
    await rerender(memorySource(snapshot, source.cacheIdentity), 'another-dashboard');
    await expect.element(pager()).not.toBeInTheDocument();
    await rerender(source, 'another-dashboard');

    await expect.element(status()).toMatchTextContent(/Page 1 of 3/);
  });

  it.each(['create', 'update', 'delete', 'bulk'] as const)('%s invalidates every scoped page and refetches active Roots with their own requests', async operation => {
    const { source, getDashboard } = pageSource();
    const mutatedSource: DashboardDataSource = { ...source,
      createRow: vi.fn(async (_id, values) => ({ ...values, id: 'created' })),
      updateRow: vi.fn(async () => {}), deleteRow: vi.fn(async () => {}), deleteBulk: vi.fn(async () => {}),
    };
    await mount(<>
      <section aria-label="Mutation root"><Dashboard.Root dataSource={mutatedSource} dashboardId="orders">
        <Dashboard.Table /><Dashboard.Pagination />
        {operation === 'create' || operation === 'update' ? <SaveProbe isUpdate={operation === 'update'} /> : <DeleteProbe isBulk={operation === 'bulk'} />}
      </Dashboard.Root></section>
      <section aria-label="Second root"><Dashboard dataSource={source} dashboardId="orders" /></section>
      <section aria-label="Unrelated root"><Dashboard dataSource={source} dashboardId="unrelated" /></section>
    </>);
    const first = page.getByRole('region', { name: 'Mutation root', exact: true });
    const second = page.getByRole('region', { name: 'Second root', exact: true });
    await expect.element(first.getByRole('navigation').getByRole('status')).toMatchTextContent('Page 1 of 3');
    await first.getByRole('button', { name: 'Last', exact: true }).click();
    await expect.element(first.getByRole('navigation').getByRole('status')).toMatchTextContent('Page 3 of 3');
    await first.getByRole('button', { name: 'First', exact: true }).click();
    await second.getByRole('button', { name: 'Next', exact: true }).click();
    await expect.element(second.getByRole('navigation').getByRole('status')).toMatchTextContent('Page 2 of 3');
    const requestCount = getDashboard.mock.calls.length;

    await first.getByRole('button', { name: 'Mutate', exact: true }).click();

    await expect.poll(() => getDashboard.mock.calls.length).toBe(requestCount + 2);
    const newRequests = getDashboard.mock.calls.slice(requestCount);
    expect(newRequests.map(call => call[0])).toEqual(['orders', 'orders']);
    expect(newRequests.map(call => call[1].pagination).sort((left, right) =>
      (left?.pageIndex ?? 0) - (right?.pageIndex ?? 0))).toEqual([
      { mode: 'page', pageIndex: 0, pageSize: 25 }, { mode: 'page', pageIndex: 1, pageSize: 25 },
    ]);
    expect(clients[0]!.getQueryState(dashboardRequestQueryKey(source, 'orders', { pagination: { mode: 'page', pageIndex: 2, pageSize: 25 } }))?.isInvalidated).toBe(true);
    expect(clients[0]!.getQueryState(dashboardRequestQueryKey(source, 'unrelated', { pagination: { mode: 'page', pageIndex: 0, pageSize: 25 } }))?.isInvalidated).toBe(false);
  });

  it('aborts departed requests and isolates their late responses from the selected scope', async () => {
    const { source, getDashboard } = pageSource();
    let resolve: ((value: DashboardSnapshot) => void) | undefined;
    let signal: AbortSignal | undefined;
    const view = await mount(<Dashboard dataSource={source} dashboardId="orders" />);
    await expect.element(status()).toMatchTextContent(/Page 1 of 3/);
    getDashboard.mockImplementationOnce((_id, _request: DashboardRequest, requestSignal) => {
      signal = requestSignal;
      return new Promise(resolveRequest => { resolve = resolveRequest; });
    });
    await pager().getByRole('button', { name: 'Next', exact: true }).click();
    await expect.element(status()).toMatchTextContent(/Loading page/);

    await view.rerender(<QueryClientProvider client={clients[0]!}><Dashboard dataSource={source} dashboardId="new" /></QueryClientProvider>);
    resolve!({ ...snapshot, rows: [{ ...snapshot.rows[0]!, 'customer.name': 'Stale response' }],
      pagination: { mode: 'page', pageIndex: 1, pageSize: 25, totalRowCount: 61 } });

    await expect.element(status()).toMatchTextContent(/Page 1 of 3/);
    expect(signal?.aborted).toBe(true);
    await expect.element(page.getByText('Stale response')).not.toBeInTheDocument();
    expect(clients[0]!.getQueryData(dashboardRequestQueryKey(source, 'orders', { pagination: { mode: 'page', pageIndex: 1, pageSize: 25 } }))).toBeUndefined();
  });
});
