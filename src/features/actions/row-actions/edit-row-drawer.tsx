import { useEffect, useId, useRef } from 'react';
import type { DashboardRow, DashboardSchema } from '../../contracts';
import { EntityForm } from '../../form/entity-form';

export function EditRowDrawer({ schema, row, onClose }: {
  schema: DashboardSchema;
  row: DashboardRow;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  return <dialog ref={dialog} aria-labelledby={titleId} onCancel={onClose} onClose={onClose}
    className="border-0 bg-white p-0 text-slate-950 shadow-xl backdrop:bg-black/20"
    style={{
      position: 'fixed', inset: '0 0 0 auto', margin: 0, marginLeft: 'auto',
      width: 'min(100vw, max(20vw, 28rem))', maxWidth: '100vw', height: '100dvh', maxHeight: '100dvh',
    }}>
    <div className="flex h-full flex-col">
      <h2 id={titleId} className="px-6 pt-6 pb-2 text-lg font-semibold">{schema.entity ? `Edit ${schema.entity}` : 'Edit row'}</h2>
      <EntityForm schema={schema} row={row} onCancel={onClose} onSuccess={onClose} />
    </div>
  </dialog>;
}
