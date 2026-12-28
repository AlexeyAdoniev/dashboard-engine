import type { DashboardSchema } from './contracts';

function requireObject(value: unknown, path: string): asserts value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error(`Invalid dashboard schema: ${path} must be an object.`);
  }
}

function requireString(value: unknown, path: string) {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new Error(`Invalid dashboard schema: ${path} must be a non-empty string.`);
  }
}

function validateStatusOptions(options: unknown, path: string) {
  requireObject(options, path);
  requireObject(options.values, `${path}.values`);
  for (const [code, status] of Object.entries(options.values)) {
    const statusPath = `${path}.values[${JSON.stringify(code)}]`;
    requireObject(status, statusPath);
    requireString(status.label, `${statusPath}.label`);
    if (status.variant !== 'neutral' && status.variant !== 'success' && status.variant !== 'warning' && status.variant !== 'danger') {
      throw new Error(`Invalid dashboard schema: ${statusPath}.variant must be neutral, success, warning or danger.`);
    }
  }
}

export function validateDashboardSchema(schema: DashboardSchema): DashboardSchema {
  requireObject(schema, 'schema');
  if (schema.version !== 1) throw new Error('Invalid dashboard schema: version must be 1.');
  requireString(schema.dashboardId, 'dashboardId');
  requireString(schema.rowIdField, 'rowIdField');
  if (!Array.isArray(schema.columns)) throw new Error('Invalid dashboard schema: columns must be an array.');

  const columns = schema.columns.filter((column, index) => {
    const path = `columns[${index}]`;
    requireObject(column, path);
    requireString(column.type, `${path}.type`);
    if (column.type !== 'text' && column.type !== 'number' && column.type !== 'date' && column.type !== 'status') return false;

    requireString(column.id, `${path}.id`);
    requireString(column.field, `${path}.field`);
    requireString(column.label, `${path}.label`);
    if (column.type === 'number' && column.options !== undefined) {
      requireObject(column.options, `${path}.options`);
      if (column.options.style === 'currency') requireString(column.options.currency, `${path}.options.currency`);
    }
    if (column.type === 'status') validateStatusOptions(column.options, `${path}.options`);
    return true;
  });

  return columns.length === schema.columns.length ? schema : { ...schema, columns };
}
