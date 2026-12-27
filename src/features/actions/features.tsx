import type { ComponentProps } from 'react';
import { useDashboardDependencies } from '../context';
import { useDashboardQuery, useDashboardSchema } from '../use-dashboard-query';
import { CreateEntityControl } from './create-entity/create-entity-control';
import { ReloadButton } from './reload-button';

export interface DashboardFeaturesProps extends ComponentProps<'div'> {
  canAddEntity?: boolean;
}

export function DashboardFeatures({ canAddEntity = false, children, className, ...props }: DashboardFeaturesProps) {
  const schema = useDashboardSchema();
  const query = useDashboardQuery();

  const { dataSource, dashboardId } = useDashboardDependencies();
  const reload = () => {
    void query.refetch({ cancelRefetch: false });
  };
  return <div {...props} data-slot="dashboard-control" className={`flex items-center justify-end gap-2 px-4 py-3 ${className ?? ''}`}>
    {children}
    <ReloadButton isFetching={query.isFetching} onReload={reload} />
    {canAddEntity && schema ? <CreateEntityControl schema={schema}
      key={JSON.stringify([dataSource.cacheIdentity, dashboardId, schema])} /> : null}
  </div>;
}
