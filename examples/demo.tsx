import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Dashboard, type DashboardDataSource, type DashboardSnapshot } from '../src';
import { nativeStatusInput } from './status-input';
import './styles.css';



const snapshot: DashboardSnapshot = {
  schema: {
    version: 1,
    dashboardId: 'inventory',
    title: 'Inventory overview',
    entity: 'Item',
    rowIdField: 'sku',
    filterColumns: ['product'],
    columns: [
      { id: 'product', field: 'name', label: 'Product', type: 'text' },
      { id: 'stock', field: 'stock', label: 'Available', type: 'number' },
      // { id: 'stock1', field: 'stock', label: 'Available', type: 'number' },
      // { id: 'stock2', field: 'stock', label: 'Available', type: 'number' },
      // { id: 'stock3', field: 'stock', label: 'Available', type: 'number' },
      // { id: 'stock3', field: 'stock', label: 'Available', type: 'number' },
      // { id: 'stock4', field: 'stock', label: 'Available', type: 'number' },
      // { id: 'stock5', field: 'stock', label: 'Available', type: 'number' },
      // { id: 'stock6', field: 'stock', label: 'Available', type: 'number' },
      { id: 'price', field: 'price', label: 'Unit price', type: 'number', options: { style: 'currency', currency: 'USD' } },
      { id: 'updated', field: 'updated', label: 'Last updated', type: 'date' },
      {
        id: 'status', field: 'status', label: 'Availability', type: 'status', options: {
          values: {
            available: { label: 'In stock', variant: 'success' },
            low: { label: 'Low stock', variant: 'warning' },
            unavailable: { label: 'Out of stock', variant: 'danger' },
          },
        },
      },

    ],
  },
  rows: [
    { sku: 'KB-001', name: 'Mechanical keyboard', stock: 42, price: 129, updated: '2026-10-12', status: 'available' },
    { sku: 'MS-002', name: 'Wireless mouse', stock: 5, price: 49.5, updated: '2026-10-13', status: 'low' },
    { sku: 'DS-003', name: 'Laptop stand', stock: 0, price: 79, updated: '2026-10-14', status: 'unavailable' },
    ...Array.from({ length: 92 }, (_, index) => ({
      sku: `IT-${String(index + 4).padStart(3, '0')}`,
      name: `Inventory item ${String(index + 4).padStart(3, '0')}`,
      stock: index % 50,
      price: 39 + index,
      updated: '2026-10-14',
      status: index % 50 === 0 ? 'unavailable' : index % 50 < 10 ? 'low' : 'available',
    })),
  ],
  aggregates: { product: 'Totals', stock: 2353, price: null },
};
let serverSnapshot = snapshot;
const source: DashboardDataSource = {
  cacheIdentity: 'demo:inventory',
  getDashboard: async () => {
    await new Promise((r) => setTimeout(r, 300));
    return serverSnapshot;
  },
  createRow: async (_dashboardId, values, signal) => {
    await new Promise(resolve => setTimeout(resolve, 300));
    signal.throwIfAborted();
    const row = { ...values, sku: crypto.randomUUID(), updated: new Date().toISOString() };
    serverSnapshot = { ...serverSnapshot, rows: [...serverSnapshot.rows, row] };
    return row;
  },
  updateRow: async (_dashboardId, rowId, values, signal) => {
    await new Promise(resolve => setTimeout(resolve, 300));
    signal.throwIfAborted();
    serverSnapshot = {
      ...serverSnapshot,
      rows: serverSnapshot.rows.map(row => row.sku === rowId
        ? { ...row, ...values, updated: new Date().toISOString() } : row),
    };
  },
  deleteRow: async (_dashboardId, rowId, signal) => {
    await new Promise(resolve => setTimeout(resolve, 300));
    signal.throwIfAborted();

    serverSnapshot = {
      ...serverSnapshot,
      rows: serverSnapshot.rows.filter(row => row[serverSnapshot.schema.rowIdField] !== rowId),
    };
  },
};
// const emptySource: DashboardDataSource = {
//   cacheIdentity: 'demo:empty',
//   getDashboard: async () => ({ ...snapshot, rows: [], aggregates: {} }),
// };
const client = new QueryClient();
const inputs = { status: nativeStatusInput };
function Demo() {
  return <main className="mx-auto max-w-[1800px]  px-6 py-12 space-y-8 px-6 py-12">
    <header className="space-y-2">
      <p className="text-sm font-medium uppercase tracking-widest text-slate-500">Dashboard engine · Beta</p>
      <h1 className="text-3xl font-semibold tracking-tight">One schema. Any dashboard.</h1>
      <p className="text-slate-600">100 initial rows with opt-in row virtualization: scroll the bounded table or filter products to explore the full dataset. Schema-driven tables with a create drawer. New Item saves to an in-memory mock server. Select a row to show Edit and Delete. Edit opens a populated drawer and saves changes to the in-memory mock server without confirmation. Delete requires confirmation, then removes the row from the in-memory mock server. Click the row's radio again or press Space to unselect.</p>
    </header>
    <Dashboard.Root dataSource={source} dashboardId="inventory" inputs={inputs} isRowActionsEnabled={true} refetchOnWindowFocus={false}>
      <section className="rounded-lg border bg-white">
        <Dashboard.Toolbar />
        <Dashboard.Control canAddEntity className='products-dashboard' />
        <Dashboard.Actions />
        <Dashboard.Table /*virtualization={{ heightPx: 480 }}*/>
          <Dashboard.Footer />
        </Dashboard.Table>
      </section>
    </Dashboard.Root>
    {/* <Dashboard dataSource={source} dashboardId="inventory1" inputs={inputs} isRowActionsEnabled={true} refetchOnWindowFocus={false} /> */}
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
