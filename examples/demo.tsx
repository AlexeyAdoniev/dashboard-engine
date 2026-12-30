import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Dashboard, type DashboardDataSource, type DashboardSnapshot } from '../src';
import { nativeStatusInput } from './status-input';
import './styles.css';
//import { extraColumns } from './utils';



// Fetched schemas require version, dashboardId, rowIdField and columns; unknown column types are dropped before rendering.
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
      { id: 'price', field: 'price', label: 'Unit price', type: 'number', options: { style: 'currency', currency: 'USD' } },
      { id: 'created', field: 'created', label: 'Created', type: 'date' },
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
    { sku: 'KB-001', name: 'Mechanical keyboard', stock: 42, price: 129, created: '2026-10-12', status: 'available' },
    { sku: 'MS-002', name: 'Wireless mouse', stock: 5, price: 49.5, created: '2026-10-13', status: 'low' },
    { sku: 'DS-003', name: 'Laptop stand', stock: 0, price: 79, created: '2026-10-14', status: 'unavailable' },
    ...Array.from({ length: 145 }, (_, index) => {
      const date = new Date('2026-10-15T00:00:00Z');
      date.setDate(date.getDate() + index);
      return {
        sku: `IT-${String(index + 4).padStart(3, '0')}`,
        name: `Inventory item ${String(index + 4).padStart(3, '0')}`,
        stock: index % 50,
        price: 39 + index,
        created: date.toLocaleDateString('en-US'),
        status: index % 50 === 0 ? 'unavailable' : index % 50 < 10 ? 'low' : 'available',
      };
    }),
  ],
  aggregates: { product: 'Totals', stock: 2353, price: null },
};
let serverSnapshot = snapshot;
const source: DashboardDataSource = {
  cacheIdentity: 'demo:inventory',
  pagination: { mode: 'page' },
  getDashboard: async (_dashboardId, request, signal) => {
    await new Promise(resolve => setTimeout(resolve, 300));
    signal.throwIfAborted();
    // This in-memory adapter is the demo server, including aggregate calculation.
    const rows = [...serverSnapshot.rows].sort((left, right) => String(left.sku).localeCompare(String(right.sku)));
    const aggregates = { product: 'All inventory', stock: rows.reduce((total, row) => total + Number(row.stock), 0), price: null };
    const pagination = request.pagination;
    if (!pagination) return { ...serverSnapshot, rows, aggregates };
    const start = pagination.pageIndex * pagination.pageSize;
    return {
      ...serverSnapshot, rows: rows.slice(start, start + pagination.pageSize), aggregates,
      pagination: { ...pagination, totalRowCount: rows.length },
    };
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
  deleteBulk: async (_dashboardId, rowIds, signal) => {
    await new Promise(resolve => setTimeout(resolve, 300));
    signal.throwIfAborted();
    const deletedIds = new Set(rowIds);
    serverSnapshot = {
      ...serverSnapshot,
      rows: serverSnapshot.rows.filter(row => !deletedIds.has(row[serverSnapshot.schema.rowIdField]!)),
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
      <p className="text-slate-600">148 initial rows with deterministic SKU ordering. Use Rows per page to choose 25 (default), 50 or 100 items; changing size returns to the first page without invalidating cached pages. Filtering and sorting affect only the current page; totals cover all inventory. Page navigation and size changes clear selection. Click a column header to sort ascending, descending, then restore server order; try Unit price for numeric sorting. Sorting only changes the loaded rows’ display order, not the supplied totals. Use checkboxes for multi-selection: the header checkbox selects all loaded rows on this page (including filtered-out rows), or clears them when checked. Partial selection shows an indeterminate checkbox; click it or press Space to select all. One selected row shows Edit and Delete; more than one shows only Delete. Actions stay on the left while Reload and New Item stay together on the right without moving the table. New Item and Edit save to an in-memory mock server; Delete requires confirmation. Toggle a checkbox or press Space to deselect.</p>
    </header>
    <Dashboard.Root dataSource={source} dashboardId="inventory" inputs={inputs} isRowActionsEnabled={true} refetchOnWindowFocus={false}>
      <section className="rounded-lg border bg-white">
        <Dashboard.Toolbar />
        <Dashboard.ActionBar>
          <Dashboard.RowActions />
          <Dashboard.Features canAddEntity className="products-dashboard" />
        </Dashboard.ActionBar>
        <Dashboard.Table heightPx={400} /*virtualization={{ heightPx: 360 }}*/  >
          <Dashboard.Footer />
        </Dashboard.Table>
        <Dashboard.Pagination />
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
