import { afterEach, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { cleanup, render } from 'vitest-browser-react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Dashboard, type DashboardSnapshot } from '../../../index';
import { memorySource, snapshot } from '../../../utils/fixtures/dashboard.fixture';

const clients: QueryClient[] = [];
function mount(data: DashboardSnapshot) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  clients.push(client);
  return render(<QueryClientProvider client={client}>
    <Dashboard dataSource={memorySource(data)} dashboardId="orders" />
  </QueryClientProvider>);
}
function rowIds() {
  return page.getByRole('row').all().slice(1).map(row => row.element().getAttribute('data-row-id'));
}
afterEach(async () => {
  await cleanup();
  clients.splice(0).forEach(client => client.clear());
});

describe('schema-driven toolbar filtering', () => {
  it.each([undefined, [], ['date'], ['missing'], ['date', 'missing']])('does not render filter without supported filter columns: %j', async filterColumns => {
    const schema = filterColumns === undefined ? snapshot.schema : { ...snapshot.schema, filterColumns };

    await mount({ ...snapshot, schema });
    await expect.element(page.getByRole('table')).toBeVisible();

    await expect.element(page.getByRole('searchbox')).not.toBeInTheDocument();
    await expect.poll(rowIds).toEqual(['1002', '1001']);
  });

  it('renders filter when an allowed column is present, including on an empty snapshot', async () => {
    const data = { ...snapshot, schema: { ...snapshot.schema, filterColumns: ['customer'] }, rows: [] };

    await mount(data);
    const input = page.getByRole('searchbox', { name: 'Filter rows' });

    await expect.element(input).toHaveValue('');
    await expect.element(page.getByText('No records to display.')).toBeVisible();
  });

  it.each([
    { columnId: 'customer', filter: 'aCmE', expectedId: '1002' },
    { columnId: 'amount', filter: '450.5', expectedId: '1002' },
    { columnId: 'status', filter: 'pEnDiNg', expectedId: '1001' },
    { columnId: 'status', filter: 'Finished', expectedId: '1002' },
  ])('filters $columnId on input using $filter and restores server order when cleared', async ({ columnId, filter, expectedId }) => {
    const columns = snapshot.schema.columns.map(column => column.type === 'status'
      ? { ...column, options: { values: { ...column.options.values, completed: { label: 'Finished', variant: 'success' as const } } } }
      : column);
    const data = { ...snapshot, schema: { ...snapshot.schema, columns, filterColumns: [columnId] } };
    await mount(data);
    const input = page.getByRole('searchbox');

    await input.fill(filter);

    await expect.poll(rowIds).toEqual([expectedId]);

    await input.fill('');

    await expect.poll(rowIds).toEqual(['1002', '1001']);
  });

  it('matches across allowed columns and ignores date, unknown and undeclared columns', async () => {
    const data = { ...snapshot, schema: { ...snapshot.schema, filterColumns: ['date', 'missing', 'customer', 'status'] } };
    await mount(data);
    const input = page.getByRole('searchbox');

    await input.fill('pending');

    await expect.poll(rowIds).toEqual(['1001']);

    for (const filter of ['2026', '450.5', 'never shown', 'no match']) {
      await input.fill(filter);

      await expect.poll(rowIds).toEqual([]);
    }
  });
});
