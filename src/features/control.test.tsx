import { afterEach, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { cleanup, render } from 'vitest-browser-react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { CSSProperties, ReactNode } from 'react';
import { Dashboard } from '../index';
import { memorySource, snapshot } from '../utils/fixtures/dashboard.fixture';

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
const source = memorySource({ ...snapshot, schema: { ...snapshot.schema, entity: 'Order' } });

describe('dashboard controls', () => {
  it('renders the optional entity button above the table and aligned right', async () => {
    await mount(<Dashboard.Root dataSource={source} dashboardId="orders">
      <Dashboard.Features canAddEntity /><Dashboard.Table />
    </Dashboard.Root>);

    const button = page.getByRole('button', { name: 'New Order' });
    const table = page.getByRole('table');

    await expect.element(button).toHaveAttribute('type', 'button');
    await expect.element(table).toBeVisible();
    expect(button.element().parentElement!.classList.contains('justify-end')).toBe(true);
    expect(button.element().compareDocumentPosition(table.element()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('aligns shared controls right even when actions are absent', async () => {
    await mount(<Dashboard.Root dataSource={source} dashboardId="orders">
      <Dashboard.ActionBar data-testid="action-bar">
        <Dashboard.RowActions />
        <Dashboard.Features canAddEntity><button type="button">Export</button></Dashboard.Features>
      </Dashboard.ActionBar>
      <Dashboard.Table />
    </Dashboard.Root>);
    const button = page.getByRole('button', { name: 'New Order' });
    await expect.element(button).toBeVisible();

    const bar = page.getByTestId('action-bar').element();
    const control = button.element().parentElement!;

    expect(control.getBoundingClientRect().right).toBe(bar.getBoundingClientRect().right - 16);
    expect(bar.getBoundingClientRect().height).toBe(64);
    await expect.element(page.getByRole('button', { name: 'Export' })).toHaveAttribute('type', 'button');
    await expect.element(button).toHaveAttribute('type', 'button');
  });

  it('does not render the button when canAddEntity is omitted', async () => {
    await mount(<Dashboard.Root dataSource={source} dashboardId="orders">
      <Dashboard.Features /><Dashboard.Table />
    </Dashboard.Root>);

    await expect.element(page.getByRole('table')).toBeVisible();
    await expect.element(page.getByRole('button', { name: /^New / })).not.toBeInTheDocument();
  });

  it('does not render the button when canAddEntity is false', async () => {
    await mount(<Dashboard.Root dataSource={source} dashboardId="orders">
      <Dashboard.Features canAddEntity={false} /><Dashboard.Table />
    </Dashboard.Root>);

    await expect.element(page.getByRole('table')).toBeVisible();
    await expect.element(page.getByRole('button', { name: /^New / })).not.toBeInTheDocument();
  });

  it('does not add controls when Control is absent', async () => {
    await mount(<Dashboard dataSource={source} dashboardId="orders" />);

    await expect.element(page.getByRole('table')).toBeVisible();
    await expect.element(page.getByRole('button', { name: /^New / })).not.toBeInTheDocument();
  });

  it('uses the default accent color', async () => {
    await mount(<Dashboard.Root dataSource={source} dashboardId="orders">
      <Dashboard.Features canAddEntity />
    </Dashboard.Root>);

    const button = page.getByRole('button', { name: 'New Order' });

    await expect.element(button).toHaveStyle({ backgroundColor: 'rgb(37, 99, 235)', color: 'rgb(255, 255, 255)' });
  });

  it('inherits client-defined accent colors', async () => {
    await mount(<div style={{ '--dashboard-accent': '#7c3aed', '--dashboard-accent-foreground': '#fef08a' } as CSSProperties}>
      <Dashboard.Root dataSource={source} dashboardId="orders">
        <Dashboard.Features canAddEntity />
      </Dashboard.Root>
    </div>);

    const button = page.getByRole('button', { name: 'New Order' });

    await expect.element(button).toHaveStyle({ backgroundColor: 'rgb(124, 58, 237)', color: 'rgb(254, 240, 138)' });
  });

  it('uses a fallback label when the schema has no entity', async () => {
    await mount(<Dashboard.Root dataSource={memorySource()} dashboardId="orders">
      <Dashboard.Features canAddEntity />
    </Dashboard.Root>);

    await expect.element(page.getByRole('button', { name: 'New entity' })).toBeVisible();
  });
});
