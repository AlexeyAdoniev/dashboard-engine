import { StrictMode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { cleanup, render } from 'vitest-browser-react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Dashboard, TableRow, dashboardRequestQueryKey, type DashboardDataSource, type DashboardRow } from '../../index';
import { memorySource, snapshot } from '../../utils/fixtures/dashboard.fixture';
import { nativeStatusInput } from '../../../examples/status-input';

const clients: QueryClient[] = [];
const createdRow: DashboardRow = { ...snapshot.rows[0], id: '1003', 'customer.name': 'New customer', amount: 12.5, rate: 0, status: 'pending' };
async function mount(options: { source?: DashboardDataSource; inputs?: Parameters<typeof Dashboard.Root>[0]['inputs']; hasRowSpy?: boolean } = {}) {
  const createRow = vi.fn<NonNullable<DashboardDataSource['createRow']>>().mockResolvedValue(createdRow);
  const source = options.source ?? { ...memorySource(), createRow };
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  clients.push(client);
  const Row = vi.fn(TableRow);
  await render(<StrictMode><QueryClientProvider client={client}>
    <Dashboard.Root dataSource={source} dashboardId="orders" inputs={options.inputs ?? { status: nativeStatusInput }}
      {...(options.hasRowSpy ? { slots: { Row } } : {})} refetchOnWindowFocus={false}>
      <Dashboard.Features canAddEntity /><Dashboard.Table />
    </Dashboard.Root>
  </QueryClientProvider></StrictMode>);
  return { source, client, createRow, Row };
}
async function openDrawer() {
  await page.getByRole('button', { name: 'New entity' }).click();
  const dialog = page.getByRole('dialog', { name: 'New entity' });
  await expect.element(dialog).toBeVisible();
  return dialog;
}
async function fillForm({ selectStatus }: { selectStatus: boolean } = { selectStatus: true }) {
  await page.getByRole('textbox', { name: 'Customer' }).fill('New customer');
  await page.getByRole('spinbutton', { name: 'Amount' }).fill('12.5');
  await page.getByRole('spinbutton', { name: 'Rate' }).fill('0');
  if (selectStatus) await page.getByRole('combobox', { name: 'Status' }).selectOptions('pending');
}
afterEach(async () => {
  await cleanup();
  clients.splice(0).forEach(client => client.clear());
});

describe('entity drawer', () => {
  it('skips status by default and submits only the default fields', async () => {
    const { createRow } = await mount({ inputs: {} });
    await openDrawer();

    await expect.element(page.getByRole('combobox')).not.toBeInTheDocument();

    await fillForm({ selectStatus: false });
    await page.getByRole('button', { name: 'Save' }).click();

    await expect.element(page.getByRole('cell', { name: 'New customer' })).toBeVisible();
    expect(createRow).toHaveBeenCalledExactlyOnceWith('orders', {
      'customer.name': 'New customer', amount: 12.5, rate: 0,
    }, expect.any(AbortSignal));
  });

  it('opens an accessible right-side drawer with an injected native status input', async () => {
    await mount();

    const dialog = (await openDrawer()).element() as HTMLDialogElement;

    expect(dialog.open).toBe(true);
    expect(dialog.getBoundingClientRect().right).toBe(window.innerWidth);
    expect(dialog.getBoundingClientRect().width).toBeGreaterThanOrEqual(window.innerWidth * 0.2);
    await expect.element(page.getByRole('textbox', { name: 'Customer' })).toBeRequired();
    expect(page.getByRole('spinbutton').all()).toHaveLength(2);
    await expect.element(page.getByLabelText('Created')).not.toBeInTheDocument();
    const status = page.getByRole('combobox', { name: 'Status' }).element() as HTMLSelectElement;
    expect(status.required).toBe(true);
    expect(status.value).toBe('');
    expect(Array.from(status.options, option => [option.value, option.label, option.disabled])).toEqual([
      ['', 'Select status', true], ['completed', 'Completed', false], ['pending', 'Pending', false],
    ]);
  });

  it('closes on Cancel and discards the draft on reopen', async () => {
    const { createRow } = await mount();
    await openDrawer();
    await fillForm();

    await page.getByRole('button', { name: 'Cancel' }).click();
    await openDrawer();

    await expect.element(page.getByRole('textbox', { name: 'Customer' })).toHaveValue('');
    await expect.element(page.getByRole('combobox', { name: 'Status' })).toHaveValue('');
    expect(createRow).not.toHaveBeenCalled();
  });

  it('updates controlled input state without rerendering dashboard rows', async () => {
    const { Row } = await mount({ hasRowSpy: true });
    await openDrawer();
    const renderCount = Row.mock.calls.length;

    await fillForm();

    await expect.element(page.getByRole('textbox', { name: 'Customer' })).toHaveValue('New customer');
    await expect.element(page.getByRole('spinbutton', { name: 'Amount' })).toHaveValue(12.5);
    await expect.element(page.getByRole('spinbutton', { name: 'Rate' })).toHaveValue(0);
    await expect.element(page.getByRole('combobox', { name: 'Status' })).toHaveValue('pending');
    expect(Row.mock.calls.length).toBe(renderCount);
  });

  it('saves typed flat-key values and appends the complete server row before closing', async () => {
    const { source, client, createRow } = await mount();
    await openDrawer();
    await fillForm();

    await page.getByRole('button', { name: 'Save' }).click();

    await expect.element(page.getByRole('cell', { name: 'New customer' })).toBeVisible();
    expect(createRow).toHaveBeenCalledExactlyOnceWith('orders', { 'customer.name': 'New customer', amount: 12.5, rate: 0, status: 'pending' }, expect.any(AbortSignal));
    await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
    expect(client.getQueryData(dashboardRequestQueryKey(source, 'orders', {}))).toEqual({ ...snapshot, rows: [...snapshot.rows, createdRow] });
  });

  it('requires all rendered fields before saving', async () => {
    const { createRow } = await mount();
    await openDrawer();

    await page.getByRole('button', { name: 'Save' }).click();

    expect(createRow).not.toHaveBeenCalled();
    await expect.element(page.getByRole('dialog')).toBeVisible();
  });

  it('requires a status selection before saving', async () => {
    const { createRow } = await mount();
    await openDrawer();
    await fillForm({ selectStatus: false });

    await page.getByRole('button', { name: 'Save' }).click();

    expect(createRow).not.toHaveBeenCalled();
    expect((page.getByRole('combobox', { name: 'Status' }).element() as HTMLSelectElement).validity.valueMissing).toBe(true);
    await expect.element(page.getByRole('dialog')).toBeVisible();
  });

  it('supports input overrides and omits fields without an input', async () => {
    await mount({
      inputs: {
        number: undefined, text: props => <input id={props.id} aria-label="Custom customer"
          value={props.value} required={props.isRequired} onChange={event => props.onChange(event.currentTarget.value)} />,
      },
    });

    await openDrawer();

    await expect.element(page.getByRole('textbox', { name: 'Custom customer' })).toBeVisible();
    await expect.element(page.getByRole('spinbutton')).not.toBeInTheDocument();
  });

  it('keeps the form and draft on failure and allows retry', async () => {
    const createRow = vi.fn<NonNullable<DashboardDataSource['createRow']>>()
      .mockRejectedValueOnce('Creation failed').mockResolvedValueOnce(createdRow);
    await mount({ source: { ...memorySource(), createRow } });
    await openDrawer();
    await fillForm();

    await page.getByRole('button', { name: 'Save' }).click();

    await expect.element(page.getByRole('alert')).toHaveTextContent('Creation failed');
    await expect.element(page.getByRole('textbox', { name: 'Customer' })).toHaveValue('New customer');

    await page.getByRole('button', { name: 'Save' }).click();

    await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
    expect(createRow).toHaveBeenCalledTimes(2);
  });

  it('aborts a pending request on cancel and ignores a late success', async () => {
    let resolveRow: (row: DashboardRow) => void = () => { throw new Error('Request not started'); };
    const createRow = vi.fn<NonNullable<DashboardDataSource['createRow']>>(() => new Promise(resolve => { resolveRow = resolve; }));
    const { source, client } = await mount({ source: { ...memorySource(), createRow } });
    await openDrawer();
    await fillForm();

    await page.getByRole('button', { name: 'Save' }).click();

    await expect.poll(() => createRow.mock.calls.length).toBe(1);
    await expect.element(page.getByRole('button', { name: 'Saving…' })).toBeDisabled();
    await expect.element(page.getByRole('textbox', { name: 'Customer' })).toBeDisabled();
    expect(client.getQueryData(dashboardRequestQueryKey(source, 'orders', {}))).toEqual(snapshot);

    await page.getByRole('button', { name: 'Cancel' }).click();
    resolveRow(createdRow);

    expect(createRow.mock.calls[0]![2].aborted).toBe(true);
    await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
    await expect.poll(() => client.isMutating()).toBe(0);
    expect(client.getQueryData(dashboardRequestQueryKey(source, 'orders', {}))).toEqual(snapshot);
  });

  it('omits every unsupported input and disables an empty form', async () => {
    await mount({ inputs: { text: undefined, number: undefined, status: undefined } });

    await openDrawer();

    await expect.element(page.getByRole('textbox')).not.toBeInTheDocument();
    await expect.element(page.getByRole('spinbutton')).not.toBeInTheDocument();
    await expect.element(page.getByRole('combobox')).not.toBeInTheDocument();
    await expect.element(page.getByRole('button', { name: 'Save' })).toBeDisabled();
  });

  it('disables Save for a read-only source', async () => {
    await mount({ source: memorySource() });

    await openDrawer();

    await expect.element(page.getByRole('button', { name: 'Save' })).toBeDisabled();
    await expect.element(page.getByText('This data source does not support creating rows.')).toBeVisible();
  });
});
