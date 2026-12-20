import { afterEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { Dashboard, useDashboardRowActions, type DashboardDataSource } from '../src';
import { memorySource, snapshot } from './fixtures';

const clients: QueryClient[] = [];
function mount(children: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  clients.push(client);
  return render(<QueryClientProvider client={client}>{children}</QueryClientProvider>);
}
afterEach(() => {
  cleanup();
  clients.splice(0).forEach(client => client.clear());
});
function Selection() {
  const { selectedRow, clearSelection } = useDashboardRowActions();
  return <><output data-testid="selection">{selectedRow ? String(selectedRow.id) : 'none'}</output>
    <button type="button" onClick={clearSelection}>Clear selection</button></>;
}
function selectedRadio(id: string) {
  return screen.getByRole('radio', { name: `Select row ${id}` }) as HTMLInputElement;
}

describe('beta row actions', () => {
  it('is opt-in and does not change the default table', async () => {
    const source = memorySource();

    mount(<Dashboard dataSource={source} dashboardId="orders" />);
    await screen.findByRole('table');

    expect(screen.queryByRole('radio')).toBeNull();
    expect(screen.getAllByRole('columnheader')).toHaveLength(5);
    expect(screen.getAllByRole('row')[1]?.hasAttribute('aria-selected')).toBe(false);
  });

  it('selects one row in the automatic layout and exposes state to composed consumers', async () => {
    const source = memorySource();
    const view = mount(<Dashboard dataSource={source} dashboardId="orders" isRowActionsEnabled />);
    await screen.findByRole('table');

    fireEvent.click(selectedRadio('1002'));

    expect(selectedRadio('1002').checked).toBe(true);
    expect(selectedRadio('1002').closest('tr')?.getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('columnheader', { name: 'Row actions (beta)' })).toBeTruthy();

    fireEvent.click(selectedRadio('1001'));

    expect(selectedRadio('1001').checked).toBe(true);
    expect(selectedRadio('1002').checked).toBe(false);
    expect(selectedRadio('1002').closest('tr')?.getAttribute('aria-selected')).toBe('false');

    view.rerender(<QueryClientProvider client={clients[0]!}>
      <Dashboard.Root dataSource={source} dashboardId="orders" isRowActionsEnabled>
        <Selection /><Dashboard.Table />
      </Dashboard.Root>
    </QueryClientProvider>);
    await screen.findByRole('table');
    fireEvent.click(selectedRadio('1002'));

    await waitFor(() => expect(screen.getByTestId('selection').textContent).toBe('1002'));

    fireEvent.click(screen.getByRole('button', { name: 'Clear selection' }));

    await waitFor(() => expect(screen.getByTestId('selection').textContent).toBe('none'));
    expect(selectedRadio('1002').checked).toBe(false);
  });

  it('supports native keyboard selection without making data cells interactive', async () => {
    mount(<Dashboard dataSource={memorySource()} dashboardId="orders" isRowActionsEnabled />);
    await screen.findByRole('table');
    selectedRadio('1002').focus();

    await userEvent.keyboard(' ');

    expect(selectedRadio('1002').checked).toBe(true);

    await userEvent.keyboard('{ArrowDown}');

    expect(selectedRadio('1001').checked).toBe(true);
    expect(selectedRadio('1002').checked).toBe(false);
    expect(document.activeElement).toBe(selectedRadio('1001'));
  });

  it('preserves selection through Reload and exposes the refreshed record to future actions', async () => {
    const getDashboard = vi.fn().mockResolvedValueOnce(snapshot).mockResolvedValue({
      ...snapshot, rows: snapshot.rows.map(row => ({ ...row, 'customer.name': 'Refreshed company' })),
    });
    const source: DashboardDataSource = { cacheIdentity: 'selection-reload', getDashboard };
    function SelectedCustomer() {
      const { selectedRow } = useDashboardRowActions();
      return <output data-testid="customer">{selectedRow?.['customer.name'] ?? 'none'}</output>;
    }
    mount(<Dashboard.Root dataSource={source} dashboardId="orders" isRowActionsEnabled>
      <SelectedCustomer /><Dashboard.Table />
    </Dashboard.Root>);
    await screen.findByRole('table');
    fireEvent.click(selectedRadio('1002'));

    fireEvent.click(screen.getByRole('button', { name: 'Reload' }));

    await waitFor(() => expect(screen.getByTestId('customer').textContent).toBe('Refreshed company'));
    expect(selectedRadio('1002').checked).toBe(true);
    expect(getDashboard).toHaveBeenCalledTimes(2);
  });

  it('keeps selection independent between roots, including native radio groups', async () => {
    const source = memorySource();

    mount(<>
      <Dashboard dataSource={source} dashboardId="orders" isRowActionsEnabled />
      <Dashboard dataSource={source} dashboardId="orders" isRowActionsEnabled />
    </>);
    await waitFor(() => expect(screen.getAllByRole('table')).toHaveLength(2));
    const tables = screen.getAllByRole('table');
    const first = within(tables[0]!).getByRole('radio', { name: 'Select row 1002' }) as HTMLInputElement;
    const second = within(tables[1]!).getByRole('radio', { name: 'Select row 1001' }) as HTMLInputElement;

    fireEvent.click(first);
    fireEvent.click(second);

    expect(first.checked).toBe(true);
    expect(second.checked).toBe(true);
    expect(first.name).not.toBe(second.name);
  });

  it('uses stable IDs across reorder and refresh, and permanently prunes removed rows', async () => {
    const source = memorySource();
    const key = ['dashboard', source.cacheIdentity, 'orders'];
    mount(<Dashboard.Root dataSource={source} dashboardId="orders" isRowActionsEnabled>
      <Selection /><Dashboard.Table />
    </Dashboard.Root>);
    await screen.findByRole('table');
    fireEvent.click(selectedRadio('1002'));

    clients[0]!.setQueryData(key, { ...snapshot, rows: [...snapshot.rows].reverse() });

    await waitFor(() => expect(screen.getAllByRole('row')[1]?.getAttribute('data-row-id')).toBe('1001'));
    expect(selectedRadio('1002').checked).toBe(true);
    expect(screen.getByTestId('selection').textContent).toBe('1002');

    clients[0]!.setQueryData(key, { ...snapshot, rows: snapshot.rows.filter(row => row.id !== '1002') });

    await waitFor(() => expect(screen.getByTestId('selection').textContent).toBe('none'));

    clients[0]!.setQueryData(key, snapshot);

    await screen.findByRole('radio', { name: 'Select row 1002' });
    expect(selectedRadio('1002').checked).toBe(false);
  });

  it('clears selection on dashboard, source scope, ID field and enablement changes', async () => {
    const source = memorySource();
    function Layout({ dataSource = source, dashboardId = 'orders', isEnabled = true }: {
      dataSource?: DashboardDataSource; dashboardId?: string; isEnabled?: boolean;
    }) {
      return <QueryClientProvider client={clients[0]!}>
        <Dashboard.Root dataSource={dataSource} dashboardId={dashboardId} isRowActionsEnabled={isEnabled}>
          <Selection /><Dashboard.Table />
        </Dashboard.Root>
      </QueryClientProvider>;
    }
    const view = mount(<Layout />);
    await screen.findByRole('table');
    fireEvent.click(selectedRadio('1002'));

    view.rerender(<Layout dashboardId="another" />);

    await screen.findByRole('table');
    expect(screen.getByTestId('selection').textContent).toBe('none');
    fireEvent.click(selectedRadio('1002'));

    view.rerender(<Layout dataSource={memorySource(snapshot, 'other-tenant')} dashboardId="another" />);

    await screen.findByRole('table');
    expect(screen.getByTestId('selection').textContent).toBe('none');
    fireEvent.click(selectedRadio('1002'));

    view.rerender(<Layout dataSource={memorySource(snapshot, 'other-tenant')} dashboardId="another" isEnabled={false} />);

    expect(screen.queryByRole('radio')).toBeNull();
    expect(screen.getByTestId('selection').textContent).toBe('none');

    view.rerender(<Layout />);
    await screen.findByRole('table');
    expect(selectedRadio('1002').checked).toBe(false);
    fireEvent.click(selectedRadio('1002'));
    clients[0]!.setQueryData(['dashboard', source.cacheIdentity, 'orders'], {
      ...snapshot, schema: { ...snapshot.schema, rowIdField: 'otherId' },
      rows: snapshot.rows.map(row => ({ ...row, otherId: row.id! })),
    });

    await waitFor(() => expect(screen.getByTestId('selection').textContent).toBe('none'));
    expect(selectedRadio('1002').checked).toBe(false);
  });

  it('supports numeric IDs, explicit presentation slots, and aligned aggregate footers', async () => {
    const source = memorySource({
      ...snapshot, rows: [{ ...snapshot.rows[0]!, id: 0 }], aggregates: { customer: 'Totals', amount: 10 },
    });

    mount(<Dashboard.Root dataSource={source} dashboardId="orders" isRowActionsEnabled
      slots={{ Header: Dashboard.Table.Header, Body: Dashboard.Table.Body, Row: Dashboard.Table.Row }}>
      <Selection />
      <Dashboard.Table><Dashboard.Footer data-testid="totals" /></Dashboard.Table>
    </Dashboard.Root>);
    await screen.findByRole('table');
    fireEvent.click(selectedRadio('0'));

    expect(selectedRadio('0').checked).toBe(true);
    expect(screen.getByTestId('selection').textContent).toBe('0');
    expect(within(screen.getByTestId('totals')).getAllByRole('cell').map(cell => cell.textContent)).toEqual([
      '', 'Totals', expect.any(String), '', '', '',
    ]);
    expect(screen.getAllByRole('columnheader')).toHaveLength(6);
  });
});
