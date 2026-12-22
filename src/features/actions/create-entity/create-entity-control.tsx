import { useState } from 'react';
import type { DashboardSchema } from '../../contracts';
import { EntityDrawer } from './create-entity-drawer';

export function CreateEntityControl({ schema }: { schema: DashboardSchema }) {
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
