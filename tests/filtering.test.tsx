import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Dashboard, type DashboardSnapshot } from '../src';
import { memorySource, snapshot } from './fixtures';

const clients: QueryClient[] = [];
function mount(data: DashboardSnapshot) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  clients.push(client);
  return render(<QueryClientProvider client={client}>
    <Dashboard dataSource={memorySource(data)} dashboardId="orders" locale="en-US" />
  </QueryClientProvider>);
}
function rowIds() {
  return screen.getAllByRole('row').slice(1).map(row => row.getAttribute('data-row-id'));
}
afterEach(() => {
  cleanup();
  clients.splice(0).forEach(client => client.clear());
});

describe('schema-driven toolbar filtering', () => {
  it.each([undefined, [], ['date'], ['missing'], ['date', 'missing']])('does not render search without supported search columns: %j', async searchColumns => {
    const schema = searchColumns === undefined ? snapshot.schema : { ...snapshot.schema, searchColumns };

    mount({ ...snapshot, schema });
    await screen.findByRole('table');

    expect(screen.queryByRole('searchbox')).toBeNull();
    expect(rowIds()).toEqual(['1002', '1001']);
  });

  it('renders search when an allowed column is present, including on an empty snapshot', async () => {
    const data = { ...snapshot, schema: { ...snapshot.schema, searchColumns: ['customer'] }, rows: [] };

    mount(data);
    const input = await screen.findByRole('searchbox', { name: 'Search rows' });

    expect((input as HTMLInputElement).value).toBe('');
    expect(screen.getByText('No records to display.')).toBeTruthy();
  });

  it.each([
    { columnId: 'customer', search: 'aCmE', expectedId: '1002' },
    { columnId: 'amount', search: '450.5', expectedId: '1002' },
    { columnId: 'status', search: 'pEnDiNg', expectedId: '1001' },
    { columnId: 'status', search: 'Finished', expectedId: '1002' },
  ])('filters $columnId on input using $search and restores server order when cleared', async ({ columnId, search, expectedId }) => {
    const columns = snapshot.schema.columns.map(column => column.type === 'status'
      ? { ...column, options: { values: { ...column.options.values, completed: { label: 'Finished', variant: 'success' as const } } } }
      : column);
    const data = { ...snapshot, schema: { ...snapshot.schema, columns, searchColumns: [columnId] } };
    mount(data);
    const input = await screen.findByRole('searchbox');

    fireEvent.change(input, { target: { value: search } });

    expect(rowIds()).toEqual([expectedId]);

    fireEvent.change(input, { target: { value: '' } });

    expect(rowIds()).toEqual(['1002', '1001']);
  });

  it('matches across allowed columns and ignores date, unknown and undeclared columns', async () => {
    const data = { ...snapshot, schema: { ...snapshot.schema, searchColumns: ['date', 'missing', 'customer', 'status'] } };
    mount(data);
    const input = await screen.findByRole('searchbox');

    fireEvent.change(input, { target: { value: 'pending' } });

    expect(rowIds()).toEqual(['1001']);

    for (const search of ['2026', '450.5', 'never shown', 'no match']) {
      fireEvent.change(input, { target: { value: search } });

      expect(rowIds()).toEqual([]);
    }
  });
});
