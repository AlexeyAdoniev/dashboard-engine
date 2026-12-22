import { useState } from 'react';
import { ConfirmModal } from '../../../components/confirm-modal';
import { useDashboardDependencies } from '../../context';
import { useDashboardSchema } from '../../use-dashboard-query';
import { EditRowDrawer } from './edit-row-drawer';
import { useDashboardRowActions } from './use-row-actions';
import { useDeleteRows } from './use-delete-rows';

export function DashboardRowActions() {
  const { selectedRows } = useDashboardRowActions();
  const { dataSource, dashboardId } = useDashboardDependencies();
  const schema = useDashboardSchema();
  const rowIds = schema ? selectedRows.map(row => row[schema.rowIdField]!) : [];
  if (rowIds.length === 0 || (rowIds.length > 1 && !dataSource.deleteBulk)) return null;
  return <RowActionButtons
    key={JSON.stringify([dataSource.cacheIdentity, dashboardId, schema?.rowIdField, rowIds])} rowIds={rowIds} />;
}
function RowActionButtons({ rowIds }: { rowIds: (string | number)[] }) {
  const { dataSource } = useDashboardDependencies();
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const { selectedRow } = useDashboardRowActions();
  const schema = useDashboardSchema();
  const isBulk = rowIds.length > 1;
  const canDelete = isBulk ? !!dataSource.deleteBulk : !!dataSource.deleteRow;
  const mutation = useDeleteRows(rowIds);
  const closeConfirmation = () => {
    if (!mutation.isPending) setIsConfirmOpen(false);
  };
  return <div role="group" aria-label="Row actions" className="flex items-center gap-2 border-b px-4 py-3">
    {!isBulk ? <button type="button" disabled={!dataSource.updateRow} onClick={() => setIsEditOpen(true)}
      className="rounded-md border px-3 py-2 text-sm font-medium focus-visible:outline-2 disabled:opacity-50">Edit</button> : null}
    {isEditOpen && selectedRow && schema ? <EditRowDrawer schema={schema} row={selectedRow}
      onClose={() => setIsEditOpen(false)} /> : null}
    {canDelete ? <>
      <button type="button" onClick={() => { mutation.reset(); setIsConfirmOpen(true); }}
        className="rounded-md border px-3 py-2 text-sm font-medium text-red-700 focus-visible:outline-2">Delete</button>
      <ConfirmModal isOpen={isConfirmOpen} title={isBulk ? `Delete ${rowIds.length} selected rows?` : 'Delete selected row?'}
        description={isBulk ? `Are you sure you want to delete ${rowIds.length} selected rows?` : 'Are you sure you want to delete the selected row?'}
        isPending={mutation.isPending} error={mutation.error}
        onConfirm={() => {
          if (!mutation.isPending) mutation.mutate();
        }} onCancel={closeConfirmation} />
    </> : null}
  </div>;
}
