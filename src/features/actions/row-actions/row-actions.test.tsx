import { afterEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { cleanup, render } from 'vitest-browser-react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { Dashboard, dashboardRequestQueryKey, useDashboardRowActions, type DashboardDataSource } from '../../../index';
import { memorySource, snapshot } from '../../../utils/fixtures/dashboard.fixture';

const clients: QueryClient[] = [];
function mount(children: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  clients.push(client);
  return render(<QueryClientProvider client={client}>{children}</QueryClientProvider>);
}
afterEach(async () => {
  await cleanup();
  clients.splice(0).forEach(client => client.clear());
});
function Selection() {
  const { selectedRow, selectedRows, clearSelection } = useDashboardRowActions();
  return <><output data-testid="selection">{selectedRow ? String(selectedRow.id) : 'none'}</output>
    <output data-testid="selections">{selectedRows.map(row => row.id).join(',')}</output>
    <button type="button" onClick={clearSelection}>Clear selection</button></>;
}
function selectedCheckbox(id: string) {
  return page.getByRole('checkbox', { name: `Select row ${id}` });
}
function selectedRow(id: string) {
  return page.getByRole('row').filter({ has: selectedCheckbox(id) });
}

describe('beta row actions', () => {
  it('is opt-in and does not change the default table', async () => {
    const source = memorySource();

    await mount(<Dashboard dataSource={source} dashboardId="orders" />);
    await expect.element(page.getByRole('table')).toBeVisible();

    await expect.element(page.getByRole('checkbox')).not.toBeInTheDocument();
    await expect.element(page.getByRole('group', { name: 'Row actions' })).not.toBeInTheDocument();
    await expect.element(page.getByRole('button', { name: 'Edit' })).not.toBeInTheDocument();
    await expect.element(page.getByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
    expect(page.getByRole('columnheader').all()).toHaveLength(5);
    await expect.element(page.getByRole('row').nth(1)).not.toHaveAttribute('aria-selected');
  });

  for (const layout of ['automatic', 'composed'] as const) {
    for (const buttonName of ['Edit', 'Delete']) {
      it(`renders ${buttonName} on selection and removes it on deselection in the ${layout} layout`, async () => {
        const source = { ...memorySource(), deleteRow: vi.fn().mockResolvedValue(undefined) };
        await mount(layout === 'automatic'
          ? <Dashboard dataSource={source} dashboardId="orders" isRowActionsEnabled />
          : <Dashboard.Root dataSource={source} dashboardId="orders" isRowActionsEnabled>
            <Dashboard.RowActions /><Dashboard.Table />
          </Dashboard.Root>);
        await expect.element(page.getByRole('table')).toBeVisible();
        await expect.element(page.getByRole('button', { name: buttonName })).not.toBeInTheDocument();

        await selectedCheckbox('1002').click();

        const actions = page.getByRole('group', { name: 'Row actions' });
        await expect.element(actions.getByRole('button', { name: buttonName })).toBeVisible();

        await selectedCheckbox('1002').click();

        await expect.element(page.getByRole('button', { name: buttonName })).not.toBeInTheDocument();
        await expect.element(actions).not.toBeInTheDocument();
      });
    }
  }

  for (const layout of ['automatic', 'composed'] as const) {
    it(`deletes only after confirmation in the ${layout} layout`, async () => {
      let data = snapshot;
      const deleteRow = vi.fn<NonNullable<DashboardDataSource['deleteRow']>>(async (_dashboardId, rowId) => {
        data = { ...data, rows: data.rows.filter(row => row.id !== rowId) };
      });
      const source = { ...memorySource(), getDashboard: vi.fn(async () => data), deleteRow };
      await mount(layout === 'automatic'
        ? <Dashboard dataSource={source} dashboardId="orders" isRowActionsEnabled />
        : <Dashboard.Root dataSource={source} dashboardId="orders" isRowActionsEnabled>
          <Dashboard.RowActions /><Dashboard.Table />
        </Dashboard.Root>);
      await selectedCheckbox('1002').click();
      const requestCount = source.getDashboard.mock.calls.length;
      const rowCount = page.getByRole('row').all().length;

      await page.getByRole('button', { name: 'Delete' }).click();
      await page.getByRole('button', { name: 'Cancel', exact: true }).click();

      await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
      await expect.element(selectedCheckbox('1002')).toBeChecked();
      expect(page.getByRole('row').all()).toHaveLength(rowCount);
      expect(deleteRow).not.toHaveBeenCalled();
      expect(source.getDashboard).toHaveBeenCalledTimes(requestCount);

      await page.getByRole('button', { name: 'Delete' }).click();
      expect(deleteRow).not.toHaveBeenCalled();
      await page.getByRole('button', { name: 'Confirm', exact: true }).click();

      await expect.element(selectedCheckbox('1002')).not.toBeInTheDocument();
      await expect.element(selectedCheckbox('1001')).toBeVisible();
      await expect.element(page.getByRole('group', { name: 'Row actions' })).not.toBeInTheDocument();
      expect(deleteRow).toHaveBeenCalledExactlyOnceWith('orders', '1002', expect.any(AbortSignal));
      await expect.poll(() => source.getDashboard.mock.calls.length).toBe(requestCount + 1);
    });
  }

  for (const layout of ['automatic', 'composed'] as const) {
    it(`hides Delete when the data source has no deleteRow in the ${layout} layout`, async () => {
      const source = memorySource();
      await mount(layout === 'automatic'
        ? <Dashboard dataSource={source} dashboardId="orders" isRowActionsEnabled />
        : <Dashboard.Root dataSource={source} dashboardId="orders" isRowActionsEnabled>
          <Dashboard.RowActions /><Dashboard.Table />
        </Dashboard.Root>);

      await selectedCheckbox('1002').click();

      await expect.element(page.getByRole('button', { name: 'Edit' })).toBeVisible();
      await expect.element(page.getByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
    });
  }

  it('blocks repeat confirmation while pending and shows deletion failures without removing the row', async () => {
    let rejectDelete!: (reason: unknown) => void;
    const deleteRow = vi.fn<NonNullable<DashboardDataSource['deleteRow']>>(() =>
      new Promise((_resolve, reject) => { rejectDelete = reject; }));
    const source = { ...memorySource(), deleteRow };
    await mount(<Dashboard dataSource={source} dashboardId="orders" isRowActionsEnabled />);
    await selectedCheckbox('1002').click();
    await page.getByRole('button', { name: 'Delete' }).click();

    await page.getByRole('button', { name: 'Confirm', exact: true }).click();

    await expect.element(page.getByRole('button', { name: 'Confirm', exact: true })).toBeDisabled();
    await expect.element(page.getByRole('button', { name: 'Cancel', exact: true })).toBeDisabled();
    await userEvent.keyboard('{Escape}');
    await expect.element(page.getByRole('dialog')).toBeVisible();
    expect(deleteRow).toHaveBeenCalledTimes(1);

    rejectDelete('Deletion failed');

    await expect.element(page.getByRole('alert')).toHaveTextContent('Deletion failed');
    await expect.element(page.getByRole('button', { name: 'Confirm', exact: true })).toBeEnabled();
    await page.getByRole('button', { name: 'Cancel', exact: true }).click();
    await expect.element(selectedCheckbox('1002')).toBeChecked();
  });

  it('confirms the bulk count, offers only Delete, and refreshes authoritative aggregates', async () => {
    // Arrange
    let data = snapshot;
    const deleteRow = vi.fn<NonNullable<DashboardDataSource['deleteRow']>>();
    const deleteBulk = vi.fn<NonNullable<DashboardDataSource['deleteBulk']>>(async (_dashboardId, rowIds) => {
      data = { ...data, rows: data.rows.filter(row => !rowIds.includes(row.id!)), aggregates: { customer: 'Server total' } };
    });
    const source = { ...memorySource(), getDashboard: vi.fn(async () => data), deleteRow, deleteBulk };
    await mount(<Dashboard.Root dataSource={source} dashboardId="orders" isRowActionsEnabled>
      <Selection /><Dashboard.RowActions /><Dashboard.Table><Dashboard.Footer /></Dashboard.Table>
    </Dashboard.Root>);
    await selectedCheckbox('1002').click();
    await selectedCheckbox('1001').click();

    // Act
    await page.getByRole('button', { name: 'Delete' }).click();

    // Assert
    await expect.element(page.getByRole('button', { name: 'Edit' })).not.toBeInTheDocument();
    await expect.element(page.getByRole('dialog', { name: 'Delete 2 selected rows?' })).toBeVisible();
    await expect.element(page.getByText('Are you sure you want to delete 2 selected rows?')).toBeVisible();
    expect(deleteBulk).not.toHaveBeenCalled();

    // Act
    await page.getByRole('button', { name: 'Confirm', exact: true }).click();

    // Assert
    await expect.poll(() => deleteBulk.mock.calls.length).toBe(1);
    await expect.element(page.getByTestId('selections')).toBeEmptyDOMElement();
    await expect.poll(() => clients[0]!.getQueryData<{ aggregates: unknown }>(dashboardRequestQueryKey(source, 'orders', {}))?.aggregates)
      .toEqual({ customer: 'Server total' });
    expect(deleteBulk).toHaveBeenCalledExactlyOnceWith('orders', ['1002', '1001'], expect.any(AbortSignal));
    expect(deleteRow).not.toHaveBeenCalled();
  });

  it('preserves all selected rows on atomic bulk failure and retries the same batch', async () => {
    // Arrange
    let data = snapshot;
    const deleteBulk = vi.fn<NonNullable<DashboardDataSource['deleteBulk']>>()
      .mockRejectedValueOnce('Bulk deletion failed')
      .mockImplementation(async (_dashboardId, rowIds) => {
        data = { ...data, rows: data.rows.filter(row => !rowIds.includes(row.id!)) };
      });
    const source = { ...memorySource(), getDashboard: vi.fn(async () => data), deleteBulk };
    await mount(<Dashboard dataSource={source} dashboardId="orders" isRowActionsEnabled />);
    await selectedCheckbox('1002').click();
    await selectedCheckbox('1001').click();
    await page.getByRole('button', { name: 'Delete' }).click();

    // Act
    await page.getByRole('button', { name: 'Confirm', exact: true }).click();

    // Assert
    await expect.element(page.getByRole('alert')).toHaveTextContent('Bulk deletion failed');
    await expect.element(selectedCheckbox('1002')).toBeChecked();
    await expect.element(selectedCheckbox('1001')).toBeChecked();
    expect(source.getDashboard).toHaveBeenCalledTimes(1);
    expect(deleteBulk).toHaveBeenCalledTimes(1);

    // Act
    await page.getByRole('button', { name: 'Confirm', exact: true }).click();

    // Assert
    await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
    expect(deleteBulk.mock.calls.map(call => call[1])).toEqual([['1002', '1001'], ['1002', '1001']]);
    await expect.poll(() => source.getDashboard.mock.calls.length).toBe(2);
  });

  it('aborts bulk deletion on selection changes and ignores late completion', async () => {
    // Arrange
    let resolveDelete!: () => void;
    const deleteBulk = vi.fn<NonNullable<DashboardDataSource['deleteBulk']>>(() => new Promise(resolve => { resolveDelete = resolve; }));
    const source = { ...memorySource(), getDashboard: vi.fn(async () => snapshot), deleteBulk };
    await mount(<Dashboard dataSource={source} dashboardId="orders" isRowActionsEnabled />);
    await selectedCheckbox('1002').click();
    await selectedCheckbox('1001').click();
    await page.getByRole('button', { name: 'Delete' }).click();
    await page.getByRole('button', { name: 'Confirm', exact: true }).click();

    // Act
    clients[0]!.setQueryData(dashboardRequestQueryKey(source, 'orders', {}), {
      ...snapshot, rows: snapshot.rows.filter(row => row.id !== '1002'),
    });

    // Assert
    await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
    expect(deleteBulk.mock.calls[0]![2].aborted).toBe(true);

    // Act
    resolveDelete();
    await new Promise(resolve => setTimeout(resolve, 50));

    // Assert
    expect(deleteBulk).toHaveBeenCalledTimes(1);
    expect(source.getDashboard).toHaveBeenCalledTimes(1);
    await expect.element(selectedCheckbox('1001')).toBeChecked();
  });

  it('passes original numeric and string IDs to one bulk request and blocks cancellation while pending', async () => {
    // Arrange
    let resolveDelete!: () => void;
    let data = {
      ...snapshot, schema: { ...snapshot.schema, rowIdField: 'sku' },
      rows: [{ ...snapshot.rows[0]!, sku: 0 }, { ...snapshot.rows[1]!, sku: 'item-1' }],
    };
    const deleteBulk = vi.fn<NonNullable<DashboardDataSource['deleteBulk']>>(() => new Promise(resolve => {
      resolveDelete = () => { data = { ...data, rows: [] }; resolve(); };
    }));
    const source = { ...memorySource(data), getDashboard: async () => data, deleteBulk };
    await mount(<Dashboard dataSource={source} dashboardId="orders" isRowActionsEnabled />);
    await selectedCheckbox('0').click();
    await selectedCheckbox('item-1').click();
    await page.getByRole('button', { name: 'Delete' }).click();

    // Act
    await page.getByRole('button', { name: 'Confirm', exact: true }).click();
    await userEvent.keyboard('{Escape}');

    // Assert
    expect(deleteBulk).toHaveBeenCalledExactlyOnceWith('orders', [0, 'item-1'], expect.any(AbortSignal));
    await expect.element(page.getByRole('button', { name: 'Confirm', exact: true })).toBeDisabled();
    await expect.element(page.getByRole('button', { name: 'Cancel', exact: true })).toBeDisabled();
    await expect.element(page.getByRole('dialog')).toBeVisible();

    // Act
    resolveDelete();

    // Assert
    await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
  });

  it('passes numeric zero IDs from a custom row ID field to deleteRow', async () => {
    const deleteRow = vi.fn<NonNullable<DashboardDataSource['deleteRow']>>().mockResolvedValue(undefined);
    const data = {
      ...snapshot, schema: { ...snapshot.schema, rowIdField: 'sku' },
      rows: [{ ...snapshot.rows[0]!, sku: 0 }],
    };
    const source = { ...memorySource(data), deleteRow };
    await mount(<Dashboard dataSource={source} dashboardId="orders" isRowActionsEnabled />);
    await selectedCheckbox('0').click();
    await page.getByRole('button', { name: 'Delete' }).click();

    await page.getByRole('button', { name: 'Confirm', exact: true }).click();

    expect(deleteRow).toHaveBeenCalledExactlyOnceWith('orders', 0, expect.any(AbortSignal));
  });

  it('selects rows independently in the automatic layout and exposes state to composed consumers', async () => {
    const source = memorySource();
    const view = await mount(<Dashboard dataSource={source} dashboardId="orders" isRowActionsEnabled />);

    await selectedCheckbox('1002').click();

    await expect.element(selectedCheckbox('1002')).toBeChecked();
    await expect.element(selectedRow('1002')).toHaveAttribute('aria-selected', 'true');
    await expect.element(page.getByRole('columnheader').last()).toBeVisible();

    await selectedCheckbox('1001').click();

    await expect.element(selectedCheckbox('1001')).toBeChecked();
    await expect.element(selectedCheckbox('1002')).toBeChecked();
    await expect.element(selectedRow('1002')).toHaveAttribute('aria-selected', 'true');

    await view.rerender(<QueryClientProvider client={clients[0]!}>
      <Dashboard.Root dataSource={source} dashboardId="orders" isRowActionsEnabled>
        <Selection /><Dashboard.Table />
      </Dashboard.Root>
    </QueryClientProvider>);
    await selectedCheckbox('1002').click();

    await expect.element(page.getByTestId('selection')).toHaveTextContent('1002');

    await selectedCheckbox('1001').click();

    await expect.element(page.getByTestId('selection')).toHaveTextContent('none');
    await expect.element(page.getByTestId('selections')).toHaveTextContent('1002,1001');

    await page.getByRole('button', { name: 'Clear selection' }).click();

    await expect.element(page.getByTestId('selection')).toHaveTextContent('none');
    await expect.element(selectedCheckbox('1002')).not.toBeChecked();
  });

  it('clears selection when the selected checkbox is clicked again in either layout', async () => {
    const source = memorySource();
    const view = await mount(<Dashboard dataSource={source} dashboardId="orders" isRowActionsEnabled />);

    await selectedCheckbox('1002').click();
    await selectedCheckbox('1002').click();

    await expect.element(selectedCheckbox('1002')).not.toBeChecked();
    await expect.element(selectedRow('1002')).toHaveAttribute('aria-selected', 'false');
    await expect.element(selectedRow('1002')).not.toHaveClass('bg-blue-50');
    for (const checkbox of page.getByRole('checkbox').all()) {
      await expect.element(checkbox).not.toBeChecked();
    }

    await view.rerender(<QueryClientProvider client={clients[0]!}>
      <Dashboard.Root dataSource={source} dashboardId="orders" isRowActionsEnabled>
        <Selection /><Dashboard.Table />
      </Dashboard.Root>
    </QueryClientProvider>);

    await selectedCheckbox('1002').click();
    await selectedCheckbox('1002').click();

    await expect.element(page.getByTestId('selection')).toHaveTextContent('none');
    await expect.element(selectedCheckbox('1002')).not.toBeChecked();

    await selectedCheckbox('1001').click();

    await expect.element(page.getByTestId('selection')).toHaveTextContent('1001');
    await expect.element(selectedCheckbox('1001')).toBeChecked();
  });

  it('supports native keyboard selection without making data cells interactive', async () => {
    await mount(<Dashboard dataSource={memorySource()} dashboardId="orders" isRowActionsEnabled />);
    await expect.element(selectedCheckbox('1002')).toBeVisible();
    selectedCheckbox('1002').element().focus();

    await userEvent.keyboard(' ');

    await expect.element(selectedCheckbox('1002')).toBeChecked();

    await userEvent.tab();

    await expect.element(selectedCheckbox('1001')).not.toBeChecked();
    await expect.element(selectedCheckbox('1002')).toBeChecked();
    await expect.element(selectedCheckbox('1001')).toHaveFocus();

    await userEvent.keyboard(' ');
    await userEvent.keyboard(' ');

    await expect.element(selectedCheckbox('1001')).not.toBeChecked();
    await expect.element(selectedRow('1001')).toHaveAttribute('aria-selected', 'false');
    await expect.element(selectedCheckbox('1001')).toHaveFocus();

    await userEvent.keyboard(' ');

    await expect.element(selectedCheckbox('1001')).toBeChecked();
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
    await mount(<Dashboard.Root dataSource={source} dashboardId="orders" isRowActionsEnabled>
      <Dashboard.Features /><SelectedCustomer /><Dashboard.Table />
    </Dashboard.Root>);
    await selectedCheckbox('1002').click();

    await page.getByRole('button', { name: 'Reload' }).click();

    await expect.element(page.getByTestId('customer')).toHaveTextContent('Refreshed company');
    await expect.element(selectedCheckbox('1002')).toBeChecked();
    expect(getDashboard).toHaveBeenCalledTimes(2);
  });

  it('keeps selection independent between roots, including native checkboxes', async () => {
    const source = memorySource();
    await mount(<>
      <Dashboard dataSource={source} dashboardId="orders" isRowActionsEnabled />
      <Dashboard dataSource={source} dashboardId="orders" isRowActionsEnabled />
    </>);
    await expect.poll(() => page.getByRole('table').all()).toHaveLength(2);
    const tables = page.getByRole('table');
    const first = tables.nth(0).getByRole('checkbox', { name: 'Select row 1002' });
    const second = tables.nth(1).getByRole('checkbox', { name: 'Select row 1001' });

    await first.click();
    await second.click();

    await expect.element(first).toBeChecked();
    await expect.element(second).toBeChecked();
    expect(first.element().getAttribute('name')).not.toBe(second.element().getAttribute('name'));
  });

  it('uses stable IDs across reorder and refresh, and permanently prunes removed rows', async () => {
    const source = memorySource();
    const key = dashboardRequestQueryKey(source, 'orders', {});
    await mount(<Dashboard.Root dataSource={source} dashboardId="orders" isRowActionsEnabled>
      <Selection /><Dashboard.Table />
    </Dashboard.Root>);
    await selectedCheckbox('1002').click();

    clients[0]!.setQueryData(key, { ...snapshot, rows: [...snapshot.rows].reverse() });

    await expect.element(page.getByRole('row').nth(1)).toHaveAttribute('data-row-id', '1001');
    await expect.element(selectedCheckbox('1002')).toBeChecked();
    await expect.element(page.getByTestId('selection')).toHaveTextContent('1002');

    clients[0]!.setQueryData(key, { ...snapshot, rows: snapshot.rows.filter(row => row.id !== '1002') });

    await expect.element(page.getByTestId('selection')).toHaveTextContent('none');

    clients[0]!.setQueryData(key, snapshot);

    await expect.element(selectedCheckbox('1002')).toBeVisible();
    await expect.element(selectedCheckbox('1002')).not.toBeChecked();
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
    const view = await mount(<Layout />);
    await selectedCheckbox('1002').click();

    await view.rerender(<Layout dashboardId="another" />);

    await expect.element(page.getByRole('table')).toBeVisible();
    await expect.element(page.getByTestId('selection')).toHaveTextContent('none');
    await selectedCheckbox('1002').click();

    await view.rerender(<Layout dataSource={memorySource(snapshot, 'other-tenant')} dashboardId="another" />);

    await expect.element(page.getByRole('table')).toBeVisible();
    await expect.element(page.getByTestId('selection')).toHaveTextContent('none');
    await selectedCheckbox('1002').click();

    await view.rerender(<Layout dataSource={memorySource(snapshot, 'other-tenant')} dashboardId="another" isEnabled={false} />);

    await expect.element(page.getByRole('checkbox')).not.toBeInTheDocument();
    await expect.element(page.getByTestId('selection')).toHaveTextContent('none');

    await view.rerender(<Layout />);
    await expect.element(selectedCheckbox('1002')).toBeVisible();
    await expect.element(selectedCheckbox('1002')).not.toBeChecked();
    await selectedCheckbox('1002').click();
    clients[0]!.setQueryData(dashboardRequestQueryKey(source, 'orders', {}), {
      ...snapshot, schema: { ...snapshot.schema, rowIdField: 'otherId' },
      rows: snapshot.rows.map(row => ({ ...row, otherId: row.id! })),
    });

    await expect.element(page.getByTestId('selection')).toHaveTextContent('none');
    await expect.element(selectedCheckbox('1002')).not.toBeChecked();
  });

  it('supports numeric IDs, explicit presentation slots, and aligned aggregate footers', async () => {
    const source = memorySource({
      ...snapshot, rows: [{ ...snapshot.rows[0]!, id: 0 }], aggregates: { customer: 'Totals', amount: 10 },
    });
    await mount(<Dashboard.Root dataSource={source} dashboardId="orders" isRowActionsEnabled
      slots={{ Header: Dashboard.Table.Header, Body: Dashboard.Table.Body, Row: Dashboard.Table.Row }}>
      <Selection />
      <Dashboard.Table><Dashboard.Footer data-testid="totals" /></Dashboard.Table>
    </Dashboard.Root>);

    await selectedCheckbox('0').click();

    await expect.element(selectedCheckbox('0')).toBeChecked();
    await expect.element(page.getByTestId('selection')).toHaveTextContent('0');
    expect(page.getByTestId('totals').getByRole('cell').elements().map(cell => cell.textContent)).toEqual([
      '', 'Totals', expect.any(String), '', '', '',
    ]);
    expect(page.getByRole('columnheader').all()).toHaveLength(6);
  });
});
