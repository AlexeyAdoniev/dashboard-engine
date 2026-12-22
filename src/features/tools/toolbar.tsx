import type { ComponentProps } from 'react';
import { useDashboardSchema } from '../use-dashboard-query';
import { Filter } from './filter/filter';

export function DashboardToolbar({ children, ...props }: ComponentProps<'div'>) {
  const schema = useDashboardSchema();
  return <div {...props}>
    {children ?? (schema?.title ? <h2 className="px-4 py-3 text-lg font-semibold">{schema.title}</h2> : null)}
    <Filter />
  </div>;
}
