import type { DashboardDataSource, DashboardRequest, DashboardSnapshot } from '../contracts';

export const defaultPageSize = 25;
export const pageSizeOptions = [defaultPageSize, 50, 100] as const;

export function updatePageSize<T extends { pageIndex: number; pageSize: number }>(state: T, pageSize: number): T {
  if (state.pageSize === pageSize || !pageSizeOptions.some(option => option === pageSize)) return state;
  return { ...state, pageIndex: 0, pageSize };
}

export function createDashboardRequest(mode: NonNullable<DashboardDataSource['pagination']>['mode'] | undefined, pageIndex: number, pageSize = defaultPageSize): DashboardRequest {
  return mode === 'page' ? { pagination: { mode, pageIndex, pageSize } } : {};
}

export function getLastPageIndex(totalRowCount: number, pageSize: number): number {
  return Math.max(0, Math.ceil(totalRowCount / pageSize) - 1);
}

export function clampPageIndex(pageIndex: number, totalRowCount: number, pageSize: number): number {
  return Math.max(0, Math.min(pageIndex, getLastPageIndex(totalRowCount, pageSize)));
}

export function validatePaginationResult(result: DashboardSnapshot['pagination'], pagination: DashboardRequest['pagination']): void {
  if (result?.mode !== pagination?.mode) throw new Error('Dashboard pagination mode does not match the request.');
  if (pagination && result) {
    if (result.pageIndex !== pagination.pageIndex || result.pageSize !== pagination.pageSize) {
      throw new Error('Dashboard page metadata does not match the requested page and size.');
    }
    if (!Number.isSafeInteger(result.totalRowCount) || result.totalRowCount < 0) {
      throw new Error('Dashboard totalRowCount must be a non-negative safe integer.');
    }
  }
}
