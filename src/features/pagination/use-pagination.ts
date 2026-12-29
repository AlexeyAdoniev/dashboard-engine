import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { DashboardDataSource, DashboardSnapshot } from '../contracts';
import { requireContext } from '../context';
import { clampPageIndex, createDashboardRequest, defaultPageSize, updatePageSize } from './logic';

interface PaginationState {
  scope: string;
  pageIndex: number;
  pageSize: number;
  totalRowCount: number | undefined;
}

export function usePaginationState(dataSource: DashboardDataSource, dashboardId: string) {
  const scope = JSON.stringify([dataSource.cacheIdentity, dashboardId, dataSource.pagination?.mode ?? null]);
  const [state, setState] = useState<PaginationState>({ scope, pageIndex: 0, pageSize: defaultPageSize, totalRowCount: undefined });
  const current = state.scope === scope ? state : { scope, pageIndex: 0, pageSize: defaultPageSize, totalRowCount: undefined };
  if (state.scope !== scope) setState(current);
  const request = createDashboardRequest(dataSource.pagination?.mode, current.pageIndex, current.pageSize);
  const setPageIndex = useCallback((pageIndex: number) => setState(previous => previous.scope === scope && previous.pageIndex !== pageIndex
    ? { ...previous, pageIndex } : previous), [scope]);
  const setPageSize = useCallback((pageSize: number) => setState(previous => previous.scope === scope
    ? updatePageSize(previous, pageSize) : previous), [scope]);
  const setTotalRowCount = useCallback((totalRowCount: number) => setState(previous => previous.scope === scope && previous.totalRowCount !== totalRowCount
    ? { ...previous, totalRowCount } : previous), [scope]);
  return { request, totalRowCount: current.totalRowCount, setPageIndex, setPageSize, setTotalRowCount };
}

export function usePaginationCorrection(snapshot: DashboardSnapshot | undefined, state: ReturnType<typeof usePaginationState>) {
  const pagination = snapshot?.pagination;
  const { setPageIndex, setTotalRowCount } = state;
  useEffect(() => {
    if (pagination?.mode !== 'page') return;
    setTotalRowCount(pagination.totalRowCount);
    const pageIndex = clampPageIndex(pagination.pageIndex, pagination.totalRowCount, pagination.pageSize);
    if (pageIndex !== pagination.pageIndex) setPageIndex(pageIndex);
  }, [pagination, setPageIndex, setTotalRowCount]);
}

export interface PaginationContextValue {
  pageIndex: number;
  pageSize: number;
  totalRowCount: number | undefined;
  isFetching: boolean;
  setPageIndex: (pageIndex: number) => void;
  setPageSize: (pageSize: number) => void;
}
export const PaginationContext = createContext<PaginationContextValue | null>(null);
export const useDashboardPagination = () => requireContext(useContext(PaginationContext));
export { defaultPageSize };
