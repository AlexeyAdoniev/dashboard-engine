import { useState, type ComponentProps } from 'react';
import { useDashboardDependencies, useDashboardQuery, useDashboardSchema } from '../controller';
import type { DashboardSchema } from '../contracts';
import { EntityDrawer } from '../entity-form';
import { ReloadButton } from '../presentation';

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
function CreateEntityControl({ schema }: { schema: DashboardSchema }) {
  const [isOpen, setIsOpen] = useState(false);
  return <>
    <button type="button" data-slot="add-entity" onClick={() => setIsOpen(true)}
      className="rounded-md px-4 py-2 text-sm font-medium"
      style={{ backgroundColor: 'var(--dashboard-accent, #2563eb)', color: 'var(--dashboard-accent-foreground, #fff)' }}>
      {schema.entity ? `New ${schema.entity}` : 'New entity'}
    </button>
    {isOpen ? <EntityDrawer schema={schema} onClose={() => setIsOpen(false)} /> : null}
  </>;
}
