import { useEffect, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { dashboardQueryKey, type DashboardSnapshot } from '../contracts';
import { ConfirmModal } from '../confirm-modal';
import { EditRowDrawer } from '../edit-row';
import { useDashboardDependencies, useDashboardRowActions, useDashboardSchema } from '../controller';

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
  const { dataSource, dashboardId } = useDashboardDependencies();
  const client = useQueryClient();
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const { selectedRow } = useDashboardRowActions();
  const schema = useDashboardSchema();
  const controller = useRef<AbortController | null>(null);
  const isBulk = rowIds.length > 1;
  const canDelete = isBulk ? !!dataSource.deleteBulk : !!dataSource.deleteRow;
  useEffect(() => {
    const requestController = new AbortController();
    controller.current = requestController;
    return () => requestController.abort();
  }, []);
  const mutation = useMutation({
    retry: false,
    mutationFn: async () => {
      const signal = controller.current!.signal;
      try {
        if (isBulk) {
          if (!dataSource.deleteBulk) throw new Error('This data source does not support bulk deletion.');
          await dataSource.deleteBulk(dashboardId, rowIds, signal);
        } else {
          if (!dataSource.deleteRow) throw new Error('This data source does not support deleting rows.');
          await dataSource.deleteRow(dashboardId, rowIds[0]!, signal);
        }
      } catch (error) {
        throw error instanceof Error ? error : new Error(String(error));
      }
    },
    onSuccess: async () => {
      if (controller.current!.signal.aborted) return;
      const queryKey = dashboardQueryKey(dataSource, dashboardId);
      await client.cancelQueries({ queryKey, exact: true });
      if (controller.current!.signal.aborted) return;
      const deletedIds = new Set(rowIds);
      client.setQueryData<DashboardSnapshot>(queryKey, previous => previous ? {
        ...previous, rows: previous.rows.filter(row => !deletedIds.has(row[previous.schema.rowIdField]!)),
      } : previous);
      // Refresh the full server snapshot, including aggregates, without calculating them locally.
      await client.invalidateQueries({ queryKey, exact: true });
    },
  });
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
