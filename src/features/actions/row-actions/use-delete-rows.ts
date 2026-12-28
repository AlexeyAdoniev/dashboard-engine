import { useEffect, useRef } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useDashboardTable } from '../../table/context';
import { dashboardQueryKey, dashboardRequestQueryKey, type DashboardSnapshot } from '../../contracts';
import { useDashboardDependencies } from '../../context';

export function useDeleteRows(rowIds: (string | number)[]) {
  const { dataSource, dashboardId } = useDashboardDependencies();
  const client = useQueryClient();
  const table = useDashboardTable();
  const controller = useRef<AbortController | null>(null);
  const isBulk = rowIds.length > 1;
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
      await client.cancelQueries({ queryKey });
      if (controller.current!.signal.aborted) return;
      const deletedIds = new Set(rowIds);
      if (dataSource.pagination === undefined) {
        client.setQueryData<DashboardSnapshot>(dashboardRequestQueryKey(dataSource, dashboardId, {}), previous => previous ? {
          ...previous, rows: previous.rows.filter(row => !deletedIds.has(row[previous.schema.rowIdField]!)),
        } : previous);
      } else {
        table.resetRowSelection(true);
      }
      // Refresh the full server snapshot, including aggregates, without calculating them locally.
      await client.invalidateQueries({ queryKey });
    },
  });
  return mutation;
}
