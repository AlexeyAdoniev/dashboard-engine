import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Dashboard, type DashboardDataSource, type DashboardSnapshot } from '../src';
import './styles.css';



const snapshot: DashboardSnapshot = {
  schema: {
    version: 1,
    dashboardId: 'inventory',
    title: 'Inventory overview',
    rowIdField: 'sku',
    columns: [
      { id: 'product', field: 'name', label: 'Product', type: 'text' },
      { id: 'stock', field: 'stock', label: 'Available', type: 'number' },
      { id: 'price', field: 'price', label: 'Unit price', type: 'number', options: { style: 'currency', currency: 'USD' } },
      { id: 'updated', field: 'updated', label: 'Last updated', type: 'date' },
      { id: 'status', field: 'status', label: 'Availability', type: 'status', options: { values: {
        available: { label: 'In stock', variant: 'success' },
        low: { label: 'Low stock', variant: 'warning' },
        unavailable: { label: 'Out of stock', variant: 'danger' },
      } } },
    ],
  },
  rows: [
    { sku: 'KB-001', name: 'Mechanical keyboard', stock: 42, price: 129, updated: '2026-10-12', status: 'available' },
    { sku: 'MS-002', name: 'Wireless mouse', stock: 5, price: 49.5, updated: '2026-10-13', status: 'low' },
    { sku: 'DS-003', name: 'Laptop stand', stock: 0, price: 79, updated: '2026-10-14', status: 'unavailable' },
  ],
  aggregates: { product: 'Totals', stock: 47, price: null },
};
const source: DashboardDataSource = {
  cacheIdentity: 'demo:inventory',
  getDashboard: async () => {
    await new Promise((r) => setTimeout(r,300));
    return snapshot;
  },
};
// const emptySource: DashboardDataSource = {
//   cacheIdentity: 'demo:empty',
//   getDashboard: async () => ({ ...snapshot, rows: [], aggregates: {} }),
// };
const client = new QueryClient();
function Demo() {
  return <main className="mx-auto max-w-[1800px]  px-6 py-12 space-y-8 px-6 py-12">
    <header className="space-y-2">
      <p className="text-sm font-medium uppercase tracking-widest text-slate-500">Dashboard engine · Beta</p>
      <h1 className="text-3xl font-semibold tracking-tight">One schema. Any dashboard.</h1>
      <p className="text-slate-600">Read-only projections, automatically rendered. This demo uses in-memory data only.</p>
    </header>
    <Dashboard.Root dataSource={source} dashboardId="inventory" locale="en-US" isRowActionsEnabled={true} refetchOnWindowFocus={false}>
      <section className="rounded-lg border bg-white">
        <Dashboard.Toolbar />
        <Dashboard.Table>
          <Dashboard.Footer />
        </Dashboard.Table>
      </section>
    </Dashboard.Root>
    {/* <Dashboard.Root dataSource={source} dashboardId="inventory" isRowActionsEnabled={true} refetchOnWindowFocus={false}>
      <section className="rounded-lg border bg-white">
        <Dashboard.Toolbar className="border-b px-4 py-3 font-semibold">Composable layout · Empty state</Dashboard.Toolbar>
        <Dashboard.Table />
      </section>
    </Dashboard.Root> */}
  </main>;
}
createRoot(document.getElementById('root')!).render(
  <StrictMode><QueryClientProvider client={client}><Demo /></QueryClientProvider></StrictMode>,
);
