import { describe, expect, it } from 'vitest';
import type { DashboardSchema } from './contracts';
import { snapshot } from '../utils/fixtures/dashboard.fixture';
import { validateDashboardSchema } from './validate-dashboard-schema';

const schema = snapshot.schema;

describe('schema validation', () => {
  it('returns a valid schema unchanged', () => {
    const response = Object.freeze({ ...schema });

    const result = validateDashboardSchema(response);

    expect(result).toBe(response);
  });

  it('allows an empty schema without optional fields', () => {
    const response: DashboardSchema = { version: 1, dashboardId: 'orders', rowIdField: 'id', columns: [] };

    const result = validateDashboardSchema(response);

    expect(result).toBe(response);
  });

  it.each(['version', 'dashboardId', 'rowIdField', 'columns'])('rejects a missing schema %s', field => {
    const response = Object.fromEntries(Object.entries(schema).filter(([key]) => key !== field));

    const validate = () => validateDashboardSchema(response as unknown as DashboardSchema);

    expect(validate).toThrow(`Invalid dashboard schema: ${field}`);
  });

  it.each([
    [null, 'schema'],
    [undefined, 'schema'],
    [[], 'schema'],
    [{ ...schema, version: 2 }, 'version'],
    [{ ...schema, dashboardId: null }, 'dashboardId'],
    [{ ...schema, dashboardId: ' ' }, 'dashboardId'],
    [{ ...schema, rowIdField: 1 }, 'rowIdField'],
    [{ ...schema, rowIdField: '' }, 'rowIdField'],
    [{ ...schema, columns: null }, 'columns'],
    [{ ...schema, columns: {} }, 'columns'],
  ])('rejects malformed schema %j', (response, path) => {
    const validate = () => validateDashboardSchema(response as unknown as DashboardSchema);

    expect(validate).toThrow(`Invalid dashboard schema: ${path}`);
  });

  it.each(['text', 'number', 'date', 'status'])('checks required fields of %s columns', type => {
    const column = { id: 'value', field: 'value', label: 'Value', type, options: { values: {} } };

    for (const field of ['id', 'field', 'label', 'type']) {
      const incompleteColumn = Object.fromEntries(Object.entries(column).filter(([key]) => key !== field));
      const response = { ...schema, columns: [incompleteColumn] } as unknown as DashboardSchema;

      const validate = () => validateDashboardSchema(response);

      expect(validate).toThrow(`Invalid dashboard schema: columns[0].${field}`);
    }
  });

  it.each([
    [null, 'columns[0]'],
    [[], 'columns[0]'],
    [{ type: null }, 'columns[0].type'],
    [{ type: 42 }, 'columns[0].type'],
    [{ type: '' }, 'columns[0].type'],
    [{ type: 'text', id: 42 }, 'columns[0].id'],
    [{ type: 'text', id: 'value', field: null }, 'columns[0].field'],
    [{ type: 'text', id: 'value', field: 'value', label: false }, 'columns[0].label'],
  ])('rejects malformed column %j', (column, path) => {
    const response = { ...schema, columns: [column] } as unknown as DashboardSchema;

    const validate = () => validateDashboardSchema(response);

    expect(validate).toThrow(`Invalid dashboard schema: ${path}`);
  });

  it.each([
    [undefined, 'options'],
    [null, 'options'],
    [{}, 'options.values'],
    [{ values: null }, 'options.values'],
    [{ values: [] }, 'options.values'],
    [{ values: { ready: null } }, 'options.values["ready"]'],
    [{ values: { ready: { variant: 'success' } } }, 'options.values["ready"].label'],
    [{ values: { ready: { label: 'Ready' } } }, 'options.values["ready"].variant'],
    [{ values: { ready: { label: 'Ready', variant: 'unknown' } } }, 'options.values["ready"].variant'],
  ])('rejects incomplete status options %j', (options, path) => {
    const column = { id: 'status', field: 'status', label: 'Status', type: 'status', options };
    const response = { ...schema, columns: [column] } as unknown as DashboardSchema;

    const validate = () => validateDashboardSchema(response);

    expect(validate).toThrow(`Invalid dashboard schema: columns[0].${path}`);
  });

  it.each(['neutral', 'success', 'warning', 'danger'])('accepts the %s status variant', variant => {
    const column = { id: 'status', field: 'status', label: 'Status', type: 'status', options: { values: { ready: { label: 'Ready', variant } } } };
    const response = { ...schema, columns: [column] } as DashboardSchema;

    const result = validateDashboardSchema(response);

    expect(result).toBe(response);
  });

  it('requires a currency code for currency columns', () => {
    const column = { id: 'price', field: 'price', label: 'Price', type: 'number', options: { style: 'currency' } };
    const response = { ...schema, columns: [column] } as unknown as DashboardSchema;

    const validate = () => validateDashboardSchema(response);

    expect(validate).toThrow('Invalid dashboard schema: columns[0].options.currency');
  });

  it('drops unsupported types without validating their other fields or mutating the schema', () => {
    const unsupported = Object.freeze({ type: 'future' });
    const columns = Object.freeze([unsupported, ...schema.columns, { type: 'image' }]);
    const response = Object.freeze({ ...schema, columns }) as unknown as DashboardSchema;

    const result = validateDashboardSchema(response);

    expect(result).not.toBe(response);
    expect(result).toEqual(schema);
    expect(result.columns).toEqual(schema.columns);
    expect(result.columns.every((column, index) => column === schema.columns[index])).toBe(true);
    expect(response.columns).toBe(columns);
    expect(response.columns).toHaveLength(schema.columns.length + 2);
  });

  it('allows all columns to be unsupported', () => {
    const response = { ...schema, columns: [{ type: 'future' }] } as unknown as DashboardSchema;

    const result = validateDashboardSchema(response);

    expect(result.columns).toEqual([]);
  });
});
