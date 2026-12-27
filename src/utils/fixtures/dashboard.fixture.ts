import type { DashboardDataSource, DashboardSnapshot } from '../..';

export const snapshot: DashboardSnapshot = {
  schema: {
    version: 1,
    dashboardId: 'orders',
    title: 'Orders',
    rowIdField: 'id',
    columns: [
      { id: 'customer', field: 'customer.name', label: 'Customer', type: 'text' },
      { id: 'amount', field: 'amount', label: 'Amount', type: 'number', options: { style: 'currency', currency: 'USD', maximumFractionDigits: 2 } },
      { id: 'rate', field: 'rate', label: 'Rate', type: 'number', options: { style: 'percent' } },
      { id: 'date', field: 'createdAt', label: 'Created', type: 'date', options: { timeZone: 'America/Los_Angeles' } },
      {
        id: 'status', field: 'status', label: 'Status', type: 'status', options: {
          values: {
            completed: { label: 'Completed', variant: 'success' },
            pending: { label: 'Pending', variant: 'warning' },
          },
        },
      },
    ],
  },
  rows: [
    { id: '1002', 'customer.name': 'Acme Ltd.', amount: 450.5, rate: 0.25, createdAt: '2026-10-12', status: 'completed', hidden: 'never shown' },
    { id: '1001', 'customer.name': 'Northstar', amount: 320, rate: 0.1, createdAt: '2026-10-13T01:00:00Z', status: 'pending' },
  ],
};
export function memorySource(data = snapshot, cacheIdentity = 'memory'): DashboardDataSource {
  return { cacheIdentity, getDashboard: async () => data };
}
