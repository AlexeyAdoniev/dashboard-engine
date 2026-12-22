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
  const query = useDashboardSnapshotQuery(props.dataSource, props.dashboardId, props.refetchOnWindowFocus ?? true);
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
          {props.children}
        </TableContext.Provider>
      </QueryContext.Provider>
    </DependenciesContext.Provider>
  );
}
