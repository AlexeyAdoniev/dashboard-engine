import { describe, expect, it } from 'vitest';
import type { DashboardRequest, DashboardSnapshot } from './contracts';
import { snapshot } from '../utils/fixtures/dashboard.fixture';
import { validateDashboardSnapshot } from './validate-dashboard-snapshot';

describe('snapshot validation', () => {
  it('returns an unpaginated snapshot unchanged', () => {
    const response = Object.freeze({ ...snapshot });

    const result = validateDashboardSnapshot(response, {});

    expect(result).toBe(response);
  });

  it('returns a valid paginated snapshot unchanged', () => {
    const pagination = Object.freeze({ mode: 'page' as const, pageIndex: 0, pageSize: 25, totalRowCount: 2 });
    const response = Object.freeze({ ...snapshot, pagination });
    const request: DashboardRequest = { pagination: { mode: 'page', pageIndex: 0, pageSize: 25 } };

    const result = validateDashboardSnapshot(response, request);

    expect(result).toBe(response);
  });

  it('propagates schema validation errors', () => {
    const response = { ...snapshot, schema: { ...snapshot.schema, rowIdField: undefined } } as unknown as DashboardSnapshot;

    const validate = () => validateDashboardSnapshot(response, {});

    expect(validate).toThrow('Invalid dashboard schema: rowIdField');
  });

  it('returns a new snapshot with unsupported columns removed and other data unchanged', () => {
    const columns = Object.freeze([...snapshot.schema.columns, Object.freeze({ type: 'future' })]);
    const schema = Object.freeze({ ...snapshot.schema, columns });
    const pagination = Object.freeze({ mode: 'page' as const, pageIndex: 0, pageSize: 25, totalRowCount: 2 });
    const aggregates = Object.freeze({ amount: 770.5 });
    const response = Object.freeze({ ...snapshot, schema, pagination, aggregates }) as unknown as DashboardSnapshot;
    const request: DashboardRequest = { pagination: { mode: 'page', pageIndex: 0, pageSize: 25 } };

    const result = validateDashboardSnapshot(response, request);

    expect(result).not.toBe(response);
    expect(result.schema.columns).toEqual(snapshot.schema.columns);
    expect(result.rows).toBe(response.rows);
    expect(result.pagination).toBe(pagination);
    expect(result.aggregates).toBe(aggregates);
    expect(response.schema.columns).toBe(columns);
    expect(response.schema.columns).toHaveLength(snapshot.schema.columns.length + 1);
  });

  it('propagates feature validation errors', () => {
    const response = { ...snapshot, pagination: { mode: 'page' as const, pageIndex: 1, pageSize: 25, totalRowCount: 50 } };
    const request: DashboardRequest = { pagination: { mode: 'page', pageIndex: 0, pageSize: 25 } };

    const validate = () => validateDashboardSnapshot(response, request);

    expect(validate).toThrow('Dashboard page metadata does not match the requested page and size.');
  });
});
