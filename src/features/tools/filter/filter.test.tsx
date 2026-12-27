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
  it('does not render filter without supported filter columns', async () => {
    await mount(snapshot);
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

  it('filters on input and restores server order when cleared', async () => {
    const data = { ...snapshot, schema: { ...snapshot.schema, filterColumns: ['customer'] } };
    await mount(data);
    const input = page.getByRole('searchbox');

    await input.fill('Acme');

    await expect.poll(rowIds).toEqual(['1002']);

    await input.fill('');

    await expect.poll(rowIds).toEqual(['1002', '1001']);
  });

  it('matches either allowed column and ignores undeclared columns', async () => {
    const data = { ...snapshot, schema: { ...snapshot.schema, filterColumns: ['customer', 'status'] } };
    await mount(data);
    const input = page.getByRole('searchbox');

    await input.fill('Acme');

    await expect.poll(rowIds).toEqual(['1002']);

    await input.fill('pending');

    await expect.poll(rowIds).toEqual(['1001']);

    await input.fill('450.5');

    await expect.poll(rowIds).toEqual([]);
  });
});
