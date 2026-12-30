import { afterEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { cleanup, render } from 'vitest-browser-react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { Dashboard, useDashboardRowActions, type DashboardDataSource, type HeaderProps } from '../../index';
import { snapshot } from '../../utils/fixtures/dashboard.fixture';

const clients: QueryClient[] = [];
const rows = [7, 0, 'last'].map(id => ({ ...snapshot.rows[0]!, id, 'customer.name': String(id) }));
function source(): DashboardDataSource {
  return { cacheIdentity: 'select-all', getDashboard: async () => ({ ...snapshot, rows }) };
}
function mount(children: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  clients.push(client);
  return render(<QueryClientProvider client={client}>{children}</QueryClientProvider>);
}
function Selection() {
  const { selectedRows } = useDashboardRowActions();
  return <output data-testid="selected-ids">{selectedRows.map(row => row.id).join(',')}</output>;
}
const all = () => page.getByRole('checkbox', { name: 'Select all loaded rows', exact: true });
const rowCheckbox = (id: string) => page.getByRole('checkbox', { name: `Select row ${id}`, exact: true });
const isIndeterminate = () => (all().element() as HTMLInputElement).indeterminate;
afterEach(async () => {
  await cleanup();
  clients.splice(0).forEach(client => client.clear());
});

describe('select all loaded rows', () => {
  for (const isComposed of [false, true]) {
    it(`selects and clears all rows with pointer and keyboard (composed=${isComposed})`, async () => {
      const dataSource = { ...source(), deleteBulk: vi.fn().mockResolvedValue(undefined) };
      await mount(isComposed
        ? <Dashboard.Root dataSource={dataSource} dashboardId="orders" isRowActionsEnabled>
          <Selection /><Dashboard.RowActions /><Dashboard.Table />
        </Dashboard.Root>
        : <Dashboard dataSource={dataSource} dashboardId="orders" isRowActionsEnabled />);
      await expect.element(all()).not.toBeChecked();
      expect(isIndeterminate()).toBe(false);

      await all().click();

      await expect.element(all()).toBeChecked();
      expect(isIndeterminate()).toBe(false);
      for (const id of ['7', '0', 'last']) await expect.element(rowCheckbox(id)).toBeChecked();
      expect(Array.from(document.querySelectorAll('tbody tr'), row => row.getAttribute('data-row-id'))).toEqual(['7', '0', 'last']);
      if (isComposed) await expect.element(page.getByTestId('selected-ids')).toHaveTextContent('7,0,last');
      await expect.element(page.getByRole('button', { name: 'Edit', exact: true })).not.toBeInTheDocument();
      await expect.element(page.getByRole('button', { name: 'Delete', exact: true })).toBeVisible();
      expect(dataSource.deleteBulk).not.toHaveBeenCalled();

      await rowCheckbox('0').click();

      await expect.element(all()).not.toBeChecked();
      expect(isIndeterminate()).toBe(true);
      await all().click();
      await expect.element(rowCheckbox('0')).toBeChecked();
      await expect.element(all()).toBeChecked();
      expect(isIndeterminate()).toBe(false);

      await all().click();

      for (const checkbox of page.getByRole('checkbox').all()) await expect.element(checkbox).not.toBeChecked();
      expect(isIndeterminate()).toBe(false);
      await expect.element(page.getByRole('group', { name: 'Row actions' })).not.toBeInTheDocument();

      all().element().focus();
      await userEvent.keyboard(' ');
      await expect.element(all()).toBeChecked();
      await userEvent.tab();
      await expect.element(page.getByRole('button', { name: 'Customer', exact: true })).toHaveFocus();
      for (let index = 0; index < snapshot.schema.columns.length; index++) await userEvent.tab();
      await expect.element(rowCheckbox('7')).toHaveFocus();
      await userEvent.keyboard(' ');
      expect(isIndeterminate()).toBe(true);
      for (let index = 0; index <= snapshot.schema.columns.length; index++) await userEvent.tab({ shift: true });
      await expect.element(all()).toHaveFocus();
      await userEvent.keyboard(' ');
      await expect.element(all()).toBeChecked();
      await userEvent.keyboard(' ');
      for (const checkbox of page.getByRole('checkbox').all()) await expect.element(checkbox).not.toBeChecked();
      expect(isIndeterminate()).toBe(false);
    });
  }

  it('passes selection state and callbacks to custom header slots, including while refreshing', async () => {
    const getDashboard = vi.fn(source().getDashboard);
    const Header = vi.fn((props: HeaderProps) => <Dashboard.Table.Header {...props} />);
    await mount(<Dashboard.Root dataSource={{ ...source(), getDashboard }} dashboardId="orders" isRowActionsEnabled slots={{ Header }}>
      <Selection /><Dashboard.Features /><Dashboard.Table />
    </Dashboard.Root>);
    await expect.element(all()).toBeVisible();
    expect(Header.mock.lastCall?.[0].selection).toMatchObject({ isChecked: false, isIndeterminate: false, isDisabled: false });

    await rowCheckbox('7').click();

    expect(Header.mock.lastCall?.[0].selection).toMatchObject({ isChecked: false, isIndeterminate: true });
    await all().click();
    await expect.element(page.getByTestId('selected-ids')).toHaveTextContent('7,0,last');
    expect(Header.mock.lastCall?.[0].selection).toMatchObject({ isChecked: true, isIndeterminate: false });
    let finishRefresh!: (value: Awaited<ReturnType<DashboardDataSource['getDashboard']>>) => void;
    getDashboard.mockImplementationOnce(() => new Promise(resolve => { finishRefresh = resolve; }));

    await page.getByRole('button', { name: 'Reload' }).click();

    await expect.element(all()).toBeDisabled();
    await expect.element(page.getByRole('table')).toHaveAttribute('aria-busy', 'true');
    expect(Header.mock.lastCall?.[0].selection?.isDisabled).toBe(true);
    finishRefresh({ ...snapshot, rows: [rows[1]!] });
    await expect.element(all()).toBeEnabled();
    await expect.element(all()).toBeChecked();
    expect(isIndeterminate()).toBe(false);
    await expect.element(page.getByTestId('selected-ids')).toHaveTextContent('0');
  });

  it('selects the whole loaded snapshot even when local filters hide rows', async () => {
    const dataSource: DashboardDataSource = { ...source(), getDashboard: async () => ({
      ...snapshot, schema: { ...snapshot.schema, filterColumns: ['customer'] }, rows,
    }) };
    await mount(<Dashboard.Root dataSource={dataSource} dashboardId="orders" isRowActionsEnabled>
      <Selection /><Dashboard.Toolbar /><Dashboard.Table />
    </Dashboard.Root>);
    await expect.element(all()).toBeVisible();
    await page.getByRole('searchbox').fill('no matches');
    await expect.element(rowCheckbox('0')).not.toBeInTheDocument();

    await all().click();

    await expect.element(all()).toBeChecked();
    await expect.element(page.getByTestId('selected-ids')).toHaveTextContent('7,0,last');
    await all().click();
    await expect.element(page.getByTestId('selected-ids')).toBeEmptyDOMElement();
  });

  it('does not expose selection controls during initial loading or for an empty snapshot', async () => {
    let finish!: (value: Awaited<ReturnType<DashboardDataSource['getDashboard']>>) => void;
    const dataSource: DashboardDataSource = { ...source(), getDashboard: () => new Promise(resolve => { finish = resolve; }) };
    await mount(<Dashboard dataSource={dataSource} dashboardId="orders" isRowActionsEnabled />);
    await expect.element(page.getByRole('checkbox')).not.toBeInTheDocument();

    finish({ ...snapshot, rows: [] });

    await expect.element(page.getByText('No records to display.')).toBeVisible();
    await expect.element(page.getByRole('checkbox')).not.toBeInTheDocument();
  });
});
