import { describe, expect, it } from 'vitest';
import type { DashboardColumn, DashboardRow, DashboardSchema } from '../../contracts';
import { getFilterColumns, matchesFilter } from './filtering';

const customerColumn: DashboardColumn = { id: 'customer', field: 'customer.name', label: 'Customer', type: 'text' };
const amountColumn: DashboardColumn = { id: 'amount', field: 'amount', label: 'Amount', type: 'number' };
const statusColumn: DashboardColumn = {
  id: 'status', field: 'status', label: 'Status', type: 'status',
  options: { values: { completed: { label: 'Finished', variant: 'success' } } },
};
const dateColumn: DashboardColumn = { id: 'date', field: 'createdAt', label: 'Created', type: 'date' };
const schema: DashboardSchema = {
  version: 1, dashboardId: 'orders', rowIdField: 'id',
  columns: [customerColumn, amountColumn, statusColumn, dateColumn],
};
const row: DashboardRow = { 'customer.name': 'Acme Ltd.', amount: 450.5, status: 'completed' };

describe('getFilterColumns', () => {
  it('returns no columns without a schema', () => {
    const result = getFilterColumns(undefined);

    expect(result).toEqual([]);
  });

  it.each([undefined, [], ['date'], ['missing'], ['date', 'missing'], ['customer.name']])(
    'returns no columns without supported column IDs: %j', filterColumns => {
      const data = filterColumns === undefined ? schema : { ...schema, filterColumns };

      const result = getFilterColumns(data);

      expect(result).toEqual([]);
    },
  );

  it('selects supported columns by ID in schema order, ignoring unsupported, unknown and duplicate IDs', () => {
    const data = { ...schema, filterColumns: ['status', 'date', 'missing', 'amount', 'customer', 'customer'] };

    const result = getFilterColumns(data);

    expect(result).toEqual([customerColumn, amountColumn, statusColumn]);
  });
});

describe('matchesFilter', () => {
  it.each([
    { column: customerColumn, filter: 'aCmE', expected: true },
    { column: customerColumn, filter: 'me Lt', expected: true },
    { column: customerColumn, filter: 'Northstar', expected: false },
    { column: amountColumn, filter: '450.5', expected: true },
    { column: amountColumn, filter: '50.', expected: true },
    { column: amountColumn, filter: '$450.50', expected: false },
    { column: statusColumn, filter: 'cOmPlEtEd', expected: true },
    { column: statusColumn, filter: 'iNiSh', expected: true },
    { column: statusColumn, filter: 'pending', expected: false },
    { column: customerColumn, filter: '', expected: true },
    { column: amountColumn, filter: '', expected: true },
    { column: statusColumn, filter: '', expected: true },
    { column: undefined, filter: 'Acme', expected: false },
    { column: undefined, filter: '', expected: false },
  ])('matches $column.type against "$filter": $expected', ({ column, filter, expected }) => {
    const result = matchesFilter(row, column, filter);

    expect(result).toBe(expected);
  });

  it.each([
    { filter: 'pEnDiNg', expected: true },
    { filter: 'Finished', expected: false },
  ])('handles a status without a configured option against "$filter": $expected', ({ filter, expected }) => {
    const data = { ...row, status: 'pending' };

    const result = matchesFilter(data, statusColumn, filter);

    expect(result).toBe(expected);
  });
});
