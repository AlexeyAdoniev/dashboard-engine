import { afterEach, describe, expect, it, vi } from 'vitest';
import type { DashboardRequest } from './contracts';
import { snapshot } from '../utils/fixtures/dashboard.fixture';
import { validatePaginationResult } from './pagination/logic';
import { validateDashboardSnapshot } from './validate-dashboard-snapshot';

vi.mock('./pagination/logic', () => ({ validatePaginationResult: vi.fn() }));

afterEach(() => {
  vi.resetAllMocks();
});

describe('snapshot validation', () => {
  it('delegates feature validation and returns the original snapshot', () => {
    const pagination = Object.freeze({ mode: 'page' as const, pageIndex: 0, pageSize: 25, totalRowCount: 2 });
    const response = Object.freeze({ ...snapshot, pagination });
    const request: DashboardRequest = { pagination: { mode: 'page', pageIndex: 0, pageSize: 25 } };

    const result = validateDashboardSnapshot(response, request);

    expect(validatePaginationResult).toHaveBeenCalledExactlyOnceWith(pagination, request.pagination);
    expect(result).toBe(response);
  });

  it('propagates the original feature validation error', () => {
    const error = new Error('Feature validation failed');
    vi.mocked(validatePaginationResult).mockImplementationOnce(() => { throw error; });

    const validate = () => validateDashboardSnapshot(snapshot, {});

    expect(validate).toThrow(error);
  });
});
