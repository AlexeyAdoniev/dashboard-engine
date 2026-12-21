import { useMemo, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { dashboardQueryKey, type DashboardDataSource } from '../contracts';
import { defaultRenderers, type RendererRegistry } from '../renderers';
import { defaultInputs, type InputRegistry } from '../inputs';
import { DashboardErrorBoundary } from '../error-boundary';
import { ReloadButton, type DashboardSlots } from '../presentation';
import { DependenciesContext, QueryContext, TableContext, type Dependencies } from './context';
import { useDashboardTableModel } from './use-dashboard-table';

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
  const query = useQuery({
    queryKey: dashboardQueryKey(props.dataSource, props.dashboardId),
    queryFn: ({ signal }) => props.dataSource.getDashboard(props.dashboardId, signal),
    refetchOnWindowFocus: props.refetchOnWindowFocus ?? true,
  });
  const reload = () => {
    void query.refetch({ cancelRefetch: false });
  };
  const isRowActionsEnabled = props.isRowActionsEnabled ?? false;
  const table = useDashboardTableModel({
    dataSource: props.dataSource,
    dashboardId: props.dashboardId,
    snapshot: query.data,
    isRowActionsEnabled,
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
      <QueryContext.Provider value={query}>
        <TableContext.Provider value={table}>
          <ReloadButton isFetching={query.isFetching} onReload={reload} />
          {props.children}
        </TableContext.Provider>
      </QueryContext.Provider>
    </DependenciesContext.Provider>
  );
}
