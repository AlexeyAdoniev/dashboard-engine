import { afterEach, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { cleanup, render } from 'vitest-browser-react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Dashboard, type DashboardDataSource, type DashboardSnapshot } from '../../index';
import type { DashboardTableProps } from '../../index';
import { memorySource, snapshot } from '../../utils/fixtures/dashboard.fixture';

const data: DashboardSnapshot = {
  ...snapshot,
  rows: Array.from({ length: 100 }, (_, index) => ({
    ...snapshot.rows[0]!, id: `row-${index}`, 'customer.name': `Customer ${index}`,
  })),
  aggregates: { customer: 'Server totals', amount: 987654 },
};
const clients: QueryClient[] = [];
async function mount(props: DashboardTableProps = {}, hasFooter = true, source: DashboardDataSource = memorySource(data)) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  clients.push(client);
  await render(<QueryClientProvider client={client}>
    <Dashboard.Root dataSource={source} dashboardId="orders">
      <Dashboard.Table {...props}>{hasFooter ? <Dashboard.Footer /> : null}</Dashboard.Table>
    </Dashboard.Root>
  </QueryClientProvider>);
  await expect.element(page.getByRole('table')).toBeVisible();
  return client;
}
function region() {
  return page.getByRole('region', { name: 'Orders scroll area' }).element();
}
function rect(selector: string) {
  return document.querySelector(selector)!.getBoundingClientRect();
}
function expectStickyGeometry() {
  const viewport = region().getBoundingClientRect();
  expect(Math.abs(rect('thead').top - viewport.top)).toBeLessThanOrEqual(2);
  expect(Math.abs(rect('tfoot').bottom - viewport.bottom)).toBeLessThanOrEqual(2);
}
afterEach(async () => {
  await cleanup();
  clients.splice(0).forEach(client => client.clear());
});

describe('fixed-height table scrolling', () => {
  it('defaults to a 480px whole viewport with native sections and sticky header/footer', async () => {
    await mount();
    const firstTopPx = rect('tbody tr').top;

    expect(region().clientHeight).toBe(480);
    expect(region().scrollHeight).toBeGreaterThan(480);
    expectStickyGeometry();
    expect(getComputedStyle(document.querySelector('tbody')!).display).toBe('table-row-group');
    expect(document.querySelectorAll('table > tbody > tr[data-row-id]')).toHaveLength(100);
    expect(document.querySelector('table > thead > tr > th')).not.toBeNull();
    expect(document.querySelector('table > tfoot > tr > td')).not.toBeNull();

    region().scrollTop = 240;

    await expect.poll(() => rect('tbody tr').top).toBeLessThan(firstTopPx - 200);
    expectStickyGeometry();

    region().scrollTop = region().scrollHeight;

    await expect.poll(() => region().scrollTop).toBeGreaterThan(240);
    expectStickyGeometry();
    expect(rect('tbody tr:last-child').bottom).toBeLessThanOrEqual(rect('tfoot').top + 2);
  });

  it('uses heightPx for the whole viewport and keeps the footer optional', async () => {
    await mount({ heightPx: 220 }, false);

    expect(region().clientHeight).toBe(220);
    expect(document.querySelector('tfoot')).toBeNull();
    expect(region().getAttribute('tabindex')).toBe('0');
    expect(rect('thead').height).toBeGreaterThan(0);
  });

  it('gives table heightPx precedence over the compatible virtualization height', async () => {
    await mount({ heightPx: 240, virtualization: { heightPx: 180 } });

    await expect.poll(() => document.querySelectorAll('tbody tr[data-row-id]').length).toBeGreaterThan(0);
    expect(region().clientHeight).toBe(240);
    expectStickyGeometry();
    expect(document.querySelectorAll('tbody tr[data-row-id]').length).toBeLessThan(100);
  });

  it('retains horizontal overflow in the same scroll region', async () => {
    await mount({ heightPx: 220 });
    const table = document.querySelector('table')!;
    table.style.minWidth = `${region().clientWidth + 600}px`;
    const headerLeftPx = rect('thead').left;

    region().scrollLeft = 200;
    region().scrollTop = 100;

    await expect.poll(() => region().scrollLeft).toBe(200);
    expect(region().scrollWidth).toBeGreaterThan(region().clientWidth);
    expect(rect('thead').left).toBeCloseTo(headerLeftPx - 200, 0);
    expectStickyGeometry();
  });

  it('preserves viewport and section geometry while fetching an existing snapshot', async () => {
    let finishFetch: ((value: DashboardSnapshot) => void) | undefined;
    let hasLoaded = false;
    const source: DashboardDataSource = {
      cacheIdentity: 'scroll-refetch',
      getDashboard: () => {
        if (!hasLoaded) {
          hasLoaded = true;
          return Promise.resolve(data);
        }
        return new Promise(resolve => { finishFetch = resolve; });
      },
    };
    const client = await mount({ heightPx: 260 }, true, source);
    region().scrollTop = 200;
    const geometry = () => {
      const viewport = region().getBoundingClientRect();
      return {
        heightPx: viewport.height, widthPx: viewport.width,
        headerTopPx: rect('thead').top - viewport.top, footerBottomPx: rect('tfoot').bottom - viewport.top
      };
    };
    const before = geometry();

    const refetch = client.invalidateQueries();

    await expect.poll(() => document.querySelector('table')!.getAttribute('aria-busy')).toBe('true');
    expect(geometry()).toEqual(before);
    expect(region().scrollTop).toBe(200);
    expect(region().hasAttribute('inert')).toBe(true);

    finishFetch!(data);
    await refetch;

    await expect.poll(() => document.querySelector('table')!.getAttribute('aria-busy')).toBe('false');
    expect(region().clientHeight).toBe(260);
    expectStickyGeometry();
  });
});
