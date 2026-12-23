import { afterEach, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { cleanup, render } from 'vitest-browser-react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Dashboard, type DashboardSnapshot } from '../../index';
import type { DashboardTableProps, BodyProps, CellProps, RowProps } from '../../index';
import { memorySource, snapshot } from '../../utils/fixtures/dashboard.fixture';

const data: DashboardSnapshot = {
  ...snapshot,
  schema: { ...snapshot.schema, filterColumns: ['customer'] },
  rows: Array.from({ length: 100 }, (_, index) => ({
    ...snapshot.rows[0]!, id: `row-${index}`, 'customer.name': `Customer ${String(index).padStart(3, '0')}`,
  })),
  aggregates: { customer: 'Server totals', amount: 987654 },
};
const clients: QueryClient[] = [];
const CustomBody = (props: BodyProps) => <Dashboard.Table.Body {...props} />;
const CustomRow = (props: RowProps) => <Dashboard.Table.Row {...props} />;
const CustomCell = ({ value }: CellProps) => <td style={{ height: value === 'Customer 001' ? 90 : 30 }}>{String(value)}</td>;
function mount(virtualization?: DashboardTableProps['virtualization'], hasCustomSlots = false, sourceData = data) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  clients.push(client);
  return render(<QueryClientProvider client={client}>
    <Dashboard.Root dataSource={memorySource(sourceData)} dashboardId="orders" isRowActionsEnabled
      slots={hasCustomSlots ? {
        Body: CustomBody,
        Row: CustomRow,
        Cell: CustomCell,
      } : {}}>
      <Dashboard.Toolbar />
      <Dashboard.Table {...(virtualization === undefined ? {} : { virtualization })}>
        <Dashboard.Footer />
      </Dashboard.Table>
    </Dashboard.Root>
  </QueryClientProvider>);
}
function mountedIds() {
  return Array.from(document.querySelectorAll('tbody tr[data-row-id]'), row => row.getAttribute('data-row-id'));
}
function scrollToEnd() {
  const region = page.getByRole('region', { name: 'Orders scroll area' }).element();
  region.scrollTop = region.scrollHeight;
  region.dispatchEvent(new Event('scroll'));
}
afterEach(async () => {
  await cleanup();
  clients.splice(0).forEach(client => client.clear());
});

describe('opt-in table row virtualization', () => {
  it.each([undefined, false])('keeps every row mounted without virtualization: %j', async virtualization => {
    const expectedIds = data.rows.map(row => String(row.id));

    await mount(virtualization);

    await expect.poll(mountedIds).toEqual(expectedIds);
    expect(page.getByRole('region').element().clientHeight).toBe(480);
    expect(document.querySelector('[data-slot="virtual-spacer"]')).toBeNull();
    expect(getComputedStyle(document.querySelector('table')!).tableLayout).toBe('auto');
    await expect.element(page.getByText('Server totals')).toBeVisible();
  });

  it('uses a bounded 480px viewport when enabled with true', async () => {
    await mount(true);

    await expect.poll(() => mountedIds().includes('row-0')).toBe(true);
    expect(page.getByRole('region').element().clientHeight).toBe(480);
    expect(mountedIds().length).toBeLessThan(100);
  });

  it('bounds the viewport, scrolls through the full model, and keeps native semantics and footer', async () => {
    await mount({ heightPx: 180, estimateRowHeightPx: 30, overscan: 2 });
    await expect.poll(() => mountedIds().includes('row-0')).toBe(true);

    const region = page.getByRole('region', { name: 'Orders scroll area' }).element();
    expect(region.clientHeight).toBe(180);
    expect(region.scrollHeight).toBeGreaterThan(region.clientHeight);
    expect(mountedIds().length).toBeLessThan(100);
    expect(document.querySelector('table > thead > tr > th')).not.toBeNull();
    expect(document.querySelector('table > tbody > tr[data-row-id] > td')).not.toBeNull();
    expect(document.querySelector('table > tfoot')?.textContent).toContain('987');
    expect(document.querySelector('tbody tr[aria-hidden="true"] > td')?.getAttribute('colspan')).toBe('6');

    const headerTopPx = document.querySelector('thead')!.getBoundingClientRect().top;
    const footerBottomPx = document.querySelector('tfoot')!.getBoundingClientRect().bottom;

    scrollToEnd();

    await expect.poll(() => mountedIds().includes('row-99')).toBe(true);
    expect(Math.abs(document.querySelector('thead')!.getBoundingClientRect().top - headerTopPx)).toBeLessThanOrEqual(2);
    expect(Math.abs(document.querySelector('tfoot')!.getBoundingClientRect().bottom - footerBottomPx)).toBeLessThanOrEqual(2);
    expect(mountedIds()).not.toContain('row-0');
    expect(mountedIds().length).toBeLessThan(100);
  });

  it.each([false, true])('keeps column widths stable across different row content (custom slots: %j)', async hasCustomSlots => {
    const sourceData = {
      ...data,
      rows: data.rows.map((row, index) => ({
        ...row, 'customer.name': index >= 80 ? 'LongCustomerName'.repeat(20) : `Customer ${index}`,
      })),
    };
    await mount({ heightPx: 180, estimateRowHeightPx: 30 }, hasCustomSlots, sourceData);
    await expect.poll(() => mountedIds().includes('row-0')).toBe(true);
    const columnWidthsPx = () => Array.from(document.querySelectorAll('thead th'), cell => cell.getBoundingClientRect().width);
    const initialWidthsPx = columnWidthsPx();
    const initialTableWidthPx = document.querySelector('table')!.getBoundingClientRect().width;

    scrollToEnd();

    await expect.poll(() => mountedIds().includes('row-99')).toBe(true);
    expect(columnWidthsPx()).toEqual(initialWidthsPx);
    expect(document.querySelector('table')!.getBoundingClientRect().width).toBe(initialTableWidthPx);
    expect(document.querySelector('tbody tr[data-row-id] > td')!.getBoundingClientRect().width).toBe(initialWidthsPx[0]);
    expect(document.querySelector('tfoot td')!.getBoundingClientRect().width).toBe(initialWidthsPx[0]);
  });

  it('resets scroll on filter changes, renders matches beyond the initial window, and restores server order', async () => {
    await mount({ heightPx: 180 });
    await expect.poll(() => mountedIds().includes('row-0')).toBe(true);
    scrollToEnd();
    await expect.poll(() => mountedIds().includes('row-99')).toBe(true);

    await page.getByRole('searchbox').fill('Customer 080');

    await expect.poll(mountedIds).toEqual(['row-80']);
    expect(page.getByRole('region').element().scrollTop).toBe(0);
    expect(document.querySelector('tfoot')?.textContent).toContain('Server totals');

    await page.getByRole('searchbox').fill('no match');

    await expect.poll(mountedIds).toEqual([]);
    await expect.element(page.getByRole('table')).toBeVisible();

    await page.getByRole('searchbox').fill('');

    await expect.poll(() => mountedIds()[0]).toBe('row-0');
    expect(mountedIds().slice(0, 3)).toEqual(['row-0', 'row-1', 'row-2']);
  });

  it('resets to the new first stable row after a snapshot replacement while scrolled', async () => {
    await mount({ heightPx: 180 });
    await expect.poll(() => mountedIds().includes('row-0')).toBe(true);
    scrollToEnd();
    await expect.poll(() => mountedIds().includes('row-99')).toBe(true);
    const client = clients[0]!;
    const query = client.getQueryCache().getAll()[0]!;
    const next = { ...data, rows: data.rows.slice(1, 40) };

    client.setQueryData(query.queryKey, next);

    await expect.poll(() => mountedIds()[0]).toBe('row-1');
    expect(page.getByRole('region').element().scrollTop).toBe(0);
    expect(mountedIds()).not.toContain('row-99');
  });

  it('supports forwarding Body/Row slots, custom native cells, dynamic measurement and offscreen selection', async () => {
    await mount({ heightPx: 180, estimateRowHeightPx: 30 }, true);
    await expect.element(page.getByLabelText('Select row row-0', { exact: true })).toBeVisible();

    await page.getByLabelText('Select row row-0', { exact: true }).click();

    await expect.element(page.getByLabelText('Select row row-0', { exact: true })).toBeChecked();
    await expect.poll(() => document.querySelector('tr[data-row-id="row-1"]')?.getBoundingClientRect().height ?? 0).toBeGreaterThanOrEqual(90);

    scrollToEnd();

    await expect.poll(() => mountedIds().includes('row-99')).toBe(true);
    expect(document.querySelector('tr[data-row-id="row-99"]')?.tagName).toBe('TR');

    const region = page.getByRole('region').element();
    region.scrollTop = 0;
    region.dispatchEvent(new Event('scroll'));

    await expect.element(page.getByLabelText('Select row row-0', { exact: true })).toBeChecked();
  });
});
