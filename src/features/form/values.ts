import type { DashboardColumn, DashboardRow } from '../contracts';

export function getValues(columns: readonly DashboardColumn[], draft: ReadonlyMap<string, string>): DashboardRow {
  return Object.fromEntries(columns.map(column => {
    const value = draft.get(column.field) ?? '';
    if (value.trim() === '') throw new Error(`${column.label} is required.`);
    if (column.type === 'number' && !Number.isFinite(Number(value))) throw new Error(`${column.label} must be a number.`);
    if (column.type === 'status' && !Object.hasOwn(column.options.values, value)) throw new Error(`${column.label} must be a listed status.`);
    return [column.field, column.type === 'number' ? Number(value) : value];
  }));
}
