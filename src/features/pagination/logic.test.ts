import { describe, expect, it } from 'vitest';
import { dashboardQueryKey, dashboardRequestQueryKey } from '../contracts';
import { memorySource, snapshot } from '../../utils/fixtures/dashboard.fixture';
import { clampPageIndex, createDashboardRequest, getLastPageIndex, updatePageSize, validatePaginationResult } from './logic';

describe('pagination logic', () => {
  it('defaults to unpaginated requests and constructs default-sized page requests', () => {
    const mode = 'page';

    const request = createDashboardRequest(mode, 0);

    expect(request).toEqual({ pagination: { mode: 'page', pageIndex: 0, pageSize: 25 } });
    expect(createDashboardRequest(undefined, 9)).toEqual({});
  });

  it.each([25, 50, 100])('changes size to %i atomically and resets the page without mutating state', pageSize => {
    const state = Object.freeze({ pageIndex: 4, pageSize: pageSize === 25 ? 50 : 25, totalRowCount: 151, scope: 'orders' });

    const next = updatePageSize(state, pageSize);

    expect(next).toEqual({ ...state, pageIndex: 0, pageSize });
    expect(state.pageIndex).toBe(4);
    expect(next).not.toBe(state);
  });

  it.each([25, 0, -1, 10, 75, 101, 25.5, NaN, Infinity])('ignores unchanged or unsupported size %i', pageSize => {
    const state = Object.freeze({ pageIndex: 3, pageSize: 25 });

    const next = updatePageSize(state, pageSize);

    expect(next).toBe(state);
  });

  it.each([
    [0, 25, 0], [1, 25, 0], [25, 25, 0], [26, 25, 1], [50, 25, 1], [51, 25, 2],
  ])('bounds total %i at size %i', (totalRowCount, pageSize, expectedIndex) => {
    const pageIndex = 100;

    const lastPageIndex = getLastPageIndex(totalRowCount, pageSize);
    const clampedPageIndex = clampPageIndex(pageIndex, totalRowCount, pageSize);

    expect(lastPageIndex).toBe(expectedIndex);
    expect(clampedPageIndex).toBe(expectedIndex);
    expect(clampPageIndex(-1, totalRowCount, pageSize)).toBe(0);
  });

  it('isolates mode, index, size and authorization scope beneath a mutation prefix', () => {
    const source = memorySource();
    const requests = [
      createDashboardRequest(undefined, 0),
      createDashboardRequest('page', 0),
      createDashboardRequest('page', 1), createDashboardRequest('page', 0, 50)];

    const keys = requests.map(request => dashboardRequestQueryKey(source, 'orders', request));

    expect(keys[0]).toEqual([...dashboardQueryKey(source, 'orders'), null]);
    expect(new Set(keys.map(key => JSON.stringify(key))).size).toBe(4);
    for (const key of keys) expect(key.slice(0, 3)).toEqual(dashboardQueryKey(source, 'orders'));
    expect(keys[1]).not.toEqual(dashboardRequestQueryKey(memorySource(snapshot, 'other'), 'orders', requests[1]!));
    expect(keys[1]).not.toEqual(dashboardRequestQueryKey(source, 'other', requests[1]!));
  });

  it('accepts an empty out-of-range requested page for correction, without mutation', () => {
    const request = createDashboardRequest('page', 3);
    const pagination = Object.freeze({ mode: 'page' as const, pageIndex: 3, pageSize: 25, totalRowCount: 2 });

    const result = validatePaginationResult(pagination, request.pagination);

    expect(result).toBeUndefined();
    expect(pagination).toEqual({ mode: 'page', pageIndex: 3, pageSize: 25, totalRowCount: 2 });
  });

  it('accepts omitted pagination for unpaginated requests', () => {
    const pagination = undefined;

    const validate = () => validatePaginationResult(pagination, undefined);

    expect(validate).not.toThrow();
  });

  it('rejects paginated responses to unpaginated requests', () => {
    const pagination = { mode: 'page' as const, pageIndex: 0, pageSize: 25, totalRowCount: 2 };

    const validate = () => validatePaginationResult(pagination, undefined);

    expect(validate).toThrow('Dashboard pagination mode does not match the request.');
  });

  it.each([
    undefined,
    { mode: 'page' as const, pageIndex: 1, pageSize: 25, totalRowCount: 50 },
    { mode: 'page' as const, pageIndex: 0, pageSize: 50, totalRowCount: 50 },
    ...[-1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1].map(totalRowCount => ({ mode: 'page' as const, pageIndex: 0, pageSize: 25, totalRowCount })),
  ])('rejects inconsistent response metadata: %j', pagination => {
    const request = createDashboardRequest('page', 0);
    const validate = () => validatePaginationResult(pagination, request.pagination);

    expect(validate).toThrow(Error);
  });
});
