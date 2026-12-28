import { afterEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { cleanup, render } from 'vitest-browser-react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Dashboard, dashboardRequestQueryKey, type DashboardDataSource } from '../../../index';
import { nativeStatusInput } from '../../../../examples/status-input';
import { memorySource, snapshot } from '../../../utils/fixtures/dashboard.fixture';

const clients: QueryClient[] = [];
async function mount(source: DashboardDataSource, isComposed = false) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: 2 } } });
  clients.push(client);
  return render(<QueryClientProvider client={client}>
    {isComposed ? <Dashboard.Root dataSource={source} dashboardId="orders" isRowActionsEnabled inputs={{ status: nativeStatusInput }}>
      <Dashboard.RowActions /><Dashboard.Table><Dashboard.Footer /></Dashboard.Table>
    </Dashboard.Root> : <Dashboard dataSource={source} dashboardId="orders" isRowActionsEnabled inputs={{ status: nativeStatusInput }} />}
  </QueryClientProvider>);
}
async function openEdit(id = '1002') {
  await page.getByRole('checkbox', { name: `Select row ${id}` }).click();
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
}
afterEach(async () => {
  await cleanup();
  clients.splice(0).forEach(client => client.clear());
});

describe('editing selected rows', () => {
  for (const isComposed of [false, true]) {
    it(`opens populated fields directly and refreshes the full snapshot (${isComposed ? 'composed' : 'automatic'})`, async () => {
      let data = snapshot;
      const updateRow = vi.fn<NonNullable<DashboardDataSource['updateRow']>>(async (_id, rowId, values) => {
        data = {
          ...data, rows: data.rows.map(row => row.id === rowId ? { ...row, ...values } : row),
          aggregates: { customer: 'Updated totals', amount: 999 },
        };
      });
      const source = { ...memorySource(), getDashboard: vi.fn(async () => data), updateRow };
      await mount(source, isComposed);

      await openEdit();

      await expect.element(page.getByRole('dialog', { name: 'Edit row' })).toBeVisible();
      await expect.element(page.getByLabelText('Customer', { exact: true })).toHaveValue('Acme Ltd.');
      await expect.element(page.getByLabelText('Amount', { exact: true })).toHaveValue(450.5);
      await expect.element(page.getByLabelText('Status', { exact: true })).toHaveValue('completed');
      await expect.element(page.getByLabelText('Created', { exact: true })).not.toBeInTheDocument();
      await expect.element(page.getByRole('button', { name: 'Confirm', exact: true })).not.toBeInTheDocument();
      expect(updateRow).not.toHaveBeenCalled();

      await page.getByLabelText('Customer', { exact: true }).fill('Edited company');
      await page.getByLabelText('Amount', { exact: true }).fill('0');
      await page.getByRole('button', { name: 'Save', exact: true }).click();

      await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
      await expect.element(page.getByRole('cell', { name: 'Edited company', exact: true })).toBeVisible();
      expect(updateRow).toHaveBeenCalledExactlyOnceWith('orders', '1002', {
        'customer.name': 'Edited company', amount: 0, rate: 0.25, status: 'completed',
      }, expect.any(AbortSignal));
      expect(source.getDashboard).toHaveBeenCalledTimes(2);
      expect(clients[0]!.getQueryData(dashboardRequestQueryKey(source, 'orders', {}))).toEqual(data);
      await expect.element(page.getByRole('checkbox', { name: 'Select row 1002' })).toBeChecked();
      if (isComposed) await expect.element(page.getByRole('cell', { name: 'Updated totals', exact: true })).toBeVisible();
    });
  }

  it('offers no Edit for multiple rows and restores it after independent deselection', async () => {
    // Arrange
    const updateRow = vi.fn<NonNullable<DashboardDataSource['updateRow']>>().mockResolvedValue(undefined);
    await mount({ ...memorySource(), updateRow });
    await page.getByRole('checkbox', { name: 'Select row 1002' }).click();

    // Act
    await page.getByRole('checkbox', { name: 'Select row 1001' }).click();

    // Assert
    await expect.element(page.getByRole('button', { name: 'Edit', exact: true })).not.toBeInTheDocument();
    await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
    expect(updateRow).not.toHaveBeenCalled();

    // Act
    await page.getByRole('checkbox', { name: 'Select row 1002' }).click();
    await page.getByRole('button', { name: 'Edit', exact: true }).click();

    // Assert
    await expect.element(page.getByRole('dialog', { name: 'Edit row' })).toBeVisible();
    await expect.element(page.getByLabelText('Customer', { exact: true })).toHaveValue('Northstar');
  });

  it('leaves Edit disabled for unsupported sources', async () => {
    await mount(memorySource());

    await page.getByRole('checkbox', { name: 'Select row 1002' }).click();

    await expect.element(page.getByRole('button', { name: 'Edit', exact: true })).toBeDisabled();
    await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
  });

  it('disables submission while pending, normalizes errors and retains the draft for retry', async () => {
    let rejectUpdate!: (reason: unknown) => void;
    const updateRow = vi.fn<NonNullable<DashboardDataSource['updateRow']>>().mockImplementationOnce(() =>
      new Promise((_resolve, reject) => { rejectUpdate = reject; })).mockResolvedValue(undefined);
    const source = { ...memorySource(), updateRow };
    await mount(source);
    await openEdit();
    await page.getByLabelText('Customer', { exact: true }).fill('Keep draft');

    await page.getByRole('button', { name: 'Save', exact: true }).click();

    await expect.element(page.getByRole('button', { name: 'Saving…' })).toBeDisabled();
    await expect.element(page.getByLabelText('Customer', { exact: true })).toBeDisabled();
    await expect.element(page.getByRole('button', { name: 'Cancel', exact: true })).toBeEnabled();
    expect(updateRow).toHaveBeenCalledTimes(1);

    rejectUpdate('Update failed');

    await expect.element(page.getByRole('alert')).toHaveTextContent('Update failed');
    await expect.element(page.getByLabelText('Customer', { exact: true })).toHaveValue('Keep draft');
    expect(updateRow).toHaveBeenCalledTimes(1);
    await expect.element(page.getByRole('checkbox', { name: 'Select row 1002' })).toBeChecked();

    await page.getByRole('button', { name: 'Save', exact: true }).click();

    await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
    expect(updateRow).toHaveBeenCalledTimes(2);
  });

  for (const isEscape of [false, true]) {
    it(`aborts pending updates on ${isEscape ? 'Escape' : 'Cancel'} and ignores late success`, async () => {
      let resolveUpdate!: () => void;
      const updateRow = vi.fn<NonNullable<DashboardDataSource['updateRow']>>(() =>
        new Promise(resolve => { resolveUpdate = resolve; }));
      const source = { ...memorySource(), getDashboard: vi.fn(async () => snapshot), updateRow };
      await mount(source);
      await openEdit();
      await page.getByRole('button', { name: 'Save', exact: true }).click();
      await expect.element(page.getByRole('button', { name: 'Saving…' })).toBeDisabled();

      if (isEscape) await userEvent.keyboard('{Escape}');
      else await page.getByRole('button', { name: 'Cancel', exact: true }).click();
      resolveUpdate();

      await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
      expect(updateRow.mock.calls[0]![3].aborted).toBe(true);
      expect(source.getDashboard).toHaveBeenCalledTimes(1);
      await expect.element(page.getByRole('checkbox', { name: 'Select row 1002' })).toBeChecked();
    });
  }

  it('aborts when the selected row disappears and does not refresh on late completion', async () => {
    let resolveUpdate!: () => void;
    const updateRow = vi.fn<NonNullable<DashboardDataSource['updateRow']>>(() =>
      new Promise(resolve => { resolveUpdate = resolve; }));
    const source = { ...memorySource(), getDashboard: vi.fn(async () => snapshot), updateRow };
    await mount(source);
    await openEdit();
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect.element(page.getByRole('button', { name: 'Saving…' })).toBeDisabled();

    clients[0]!.setQueryData(dashboardRequestQueryKey(source, 'orders', {}), {
      ...snapshot, rows: snapshot.rows.filter(row => row.id !== '1002'),
    });

    await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
    expect(updateRow.mock.calls[0]![3].aborted).toBe(true);

    resolveUpdate();
    await openEdit('1001');

    await expect.element(page.getByLabelText('Customer', { exact: true })).toHaveValue('Northstar');
    expect(source.getDashboard).toHaveBeenCalledTimes(1);
  });

  it('keeps numeric zero IDs immutable even when the ID is a schema column', async () => {
    const data = {
      ...snapshot, schema: {
        ...snapshot.schema, rowIdField: 'sku', columns: [
          { id: 'identifier', field: 'sku', label: 'SKU', type: 'number' as const }, ...snapshot.schema.columns,
        ],
      }, rows: [{ ...snapshot.rows[0]!, sku: 0 }],
    };
    const updateRow = vi.fn<NonNullable<DashboardDataSource['updateRow']>>().mockResolvedValue(undefined);
    await mount({ ...memorySource(data), updateRow });
    await openEdit('0');

    await expect.element(page.getByLabelText('SKU', { exact: true })).not.toBeInTheDocument();
    await page.getByRole('button', { name: 'Save', exact: true }).click();

    await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
    expect(updateRow).toHaveBeenCalledExactlyOnceWith('orders', 0, {
      'customer.name': 'Acme Ltd.', amount: 450.5, rate: 0.25, status: 'completed',
    }, expect.any(AbortSignal));
  });
});
