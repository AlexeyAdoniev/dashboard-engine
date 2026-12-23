import { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { cleanup, render } from 'vitest-browser-react';
import { Dashboard } from '../index';
import { memorySource } from '../utils/fixtures/dashboard.fixture';

const clients: QueryClient[] = [];
afterEach(async () => {
  await cleanup();
  clients.splice(0).forEach(client => client.clear());
  vi.restoreAllMocks();
});

it.each(['automatic', 'composed'] as const)('contains a throwing renderer in the %s layout without breaking the app', async layout => {
  const error = new Error('Broken custom renderer');
  const report = vi.spyOn(console, 'error');
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  clients.push(client);
  const source = memorySource();
  const props = {
    dataSource: source,
    dashboardId: 'orders',
    renderers: { text: () => { throw error; } },
  };
  function App() {
    const [count, setCount] = useState(0);
    return <QueryClientProvider client={client}>
      <button type="button" onClick={() => setCount(value => value + 1)}>Outside clicks: {count}</button>
      {layout === 'automatic' ? <Dashboard {...props} /> : <Dashboard.Root {...props}>
        <Dashboard.Table />
      </Dashboard.Root>}
    </QueryClientProvider>;
  }

  await render(<App />);
  await expect.element(page.getByRole('alert')).toHaveTextContent('This dashboard could not be displayed. Please reload the page or contact support.');
  await page.getByRole('button', { name: 'Outside clicks: 0' }).click();

  await expect.element(page.getByRole('button', { name: 'Outside clicks: 1' })).toBeVisible();
  await expect.element(page.getByRole('table')).not.toBeInTheDocument();
  await expect.element(page.getByRole('button', { name: 'Retry', exact: true })).not.toBeInTheDocument();
  expect(report).toHaveBeenCalledWith('Dashboard rendering failed.', error,
    expect.objectContaining({ componentStack: expect.any(String) }));
});
