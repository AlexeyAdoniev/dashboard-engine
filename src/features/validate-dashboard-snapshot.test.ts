import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DashboardRequest } from './contracts';
import { snapshot } from '../utils/fixtures/dashboard.fixture';
import { validatePaginationResult } from './pagination/logic';
import { validateDashboardSnapshot } from './validate-dashboard-snapshot';
import { validateDashboardSchema } from './validate-dashboard-schema';

vi.mock('./pagination/logic', () => ({ validatePaginationResult: vi.fn() }));
vi.mock('./validate-dashboard-schema', () => ({ validateDashboardSchema: vi.fn() }));

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(validateDashboardSchema).mockImplementation(schema => schema);
});

describe('snapshot validation', () => {
  it('delegates feature validation and returns the original snapshot', () => {
    const pagination = Object.freeze({ mode: 'page' as const, pageIndex: 0, pageSize: 25, totalRowCount: 2 });
    const response = Object.freeze({ ...snapshot, pagination });
    const request: DashboardRequest = { pagination: { mode: 'page', pageIndex: 0, pageSize: 25 } };

    const result = validateDashboardSnapshot(response, request);

    expect(validatePaginationResult).toHaveBeenCalledExactlyOnceWith(pagination, request.pagination);
    expect(validateDashboardSchema).toHaveBeenCalledExactlyOnceWith(response.schema);
    expect(result).toBe(response);
  });

  it('returns a new snapshot when schema validation returns a new schema', () => {
    const response = Object.freeze({ ...snapshot, aggregates: { amount: 770.5 } });
    const schema = { ...snapshot.schema, columns: [] };
    vi.mocked(validateDashboardSchema).mockReturnValueOnce(schema);

    const result = validateDashboardSnapshot(response, {});

    expect(result).toEqual({ ...response, schema });
    expect(result).not.toBe(response);
    expect(result.schema).toBe(schema);
    expect(result.rows).toBe(response.rows);
    expect(result.aggregates).toBe(response.aggregates);
    expect(response.schema).toBe(snapshot.schema);
  });

  it.each([
    ['pagination', validatePaginationResult],
    ['schema', validateDashboardSchema],
  ] as const)('propagates the original %s validation error', (_feature, validator) => {
    const error = new Error('Feature validation failed');
    vi.mocked(validator).mockImplementationOnce(() => { throw error; });

    const validate = () => validateDashboardSnapshot(snapshot, {});

    expect(validate).toThrow(error);
  });
});
