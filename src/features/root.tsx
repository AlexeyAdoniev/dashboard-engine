import { useMemo, type ReactNode } from 'react';
import type { DashboardDataSource } from './contracts';
import { defaultRenderers, type RendererRegistry } from './table/cell-renderers/renderers';
import { defaultInputs, type InputRegistry } from './form/input-renderers/inputs';
import { DashboardErrorBoundary } from './error-boundary';
import type { DashboardSlots } from './table/slots';
import { DependenciesContext, type Dependencies } from './context';
import { QueryContext, useDashboardSnapshotQuery } from './use-dashboard-query';
import { TableContext } from './table/context';
import { useDashboardTableModel } from './table/use-table-model';
import { PaginationContext, usePaginationState, usePaginationCorrection, defaultPageSize } from './pagination/use-pagination';

export interface DashboardRootProps {
  dataSource: DashboardDataSource;
  dashboardId: string;
  renderers?: Partial<RendererRegistry>;
  inputs?: InputRegistry;
  slots?: Partial<DashboardSlots>;
  /** Beta: enable single-row selection for future row actions. */
  isRowActionsEnabled?: boolean;
  refetchOnWindowFocus?: boolean;
  children?: ReactNode;
}

export function DashboardRoot(props: DashboardRootProps) {
  return <DashboardErrorBoundary><DashboardRootContent {...props} /></DashboardErrorBoundary>;
}

function DashboardRootContent(props: DashboardRootProps) {
  const pagination = usePaginationState(props.dataSource, props.dashboardId);
  const query = useDashboardSnapshotQuery(props.dataSource, props.dashboardId, pagination.request, props.refetchOnWindowFocus ?? true);
  usePaginationCorrection(query.data, pagination);
  const requestedPagination = pagination.request.pagination;
  const paginationContext = {
    isPageMode: requestedPagination?.mode === 'page',
    pageIndex: requestedPagination?.pageIndex ?? 0,
    pageSize: requestedPagination?.pageSize ?? defaultPageSize,
    totalRowCount: query.data?.pagination ? query.data.pagination.totalRowCount : pagination.totalRowCount,
    isFetching: query.isFetching,
    setPageIndex: pagination.setPageIndex,
  };
  const isRowActionsEnabled = props.isRowActionsEnabled ?? false;
  const table = useDashboardTableModel({
    dataSource: props.dataSource,
    dashboardId: props.dashboardId,
    snapshot: query.data,
    isRowActionsEnabled,
    request: pagination.request,
  });
  const dependencies = useMemo<Dependencies>(() => ({
    dataSource: props.dataSource,
    dashboardId: props.dashboardId,
    inputs: { ...defaultInputs, ...props.inputs },
    renderers: { ...defaultRenderers, ...props.renderers },
    slots: props.slots ?? {},
    isRowActionsEnabled,
  }), [props.dataSource, props.dashboardId, props.inputs, props.renderers, props.slots, isRowActionsEnabled]);
  return (
    <DependenciesContext.Provider value={dependencies}>
      <PaginationContext.Provider value={paginationContext}>
        <QueryContext.Provider value={query}>
          <TableContext.Provider value={table}>
            {props.children}
          </TableContext.Provider>
        </QueryContext.Provider>
      </PaginationContext.Provider>
    </DependenciesContext.Provider>
  );
}
