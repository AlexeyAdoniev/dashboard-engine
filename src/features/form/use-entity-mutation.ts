import { useEffect, useRef } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { dashboardQueryKey, dashboardRequestQueryKey, type DashboardRow, type DashboardSchema, type DashboardSnapshot } from '../contracts';
import { useDashboardDependencies } from '../context';

export function useEntityMutation(schema: DashboardSchema, row: DashboardRow | undefined, onSuccess: () => void) {
  const { dataSource, dashboardId } = useDashboardDependencies();
  const client = useQueryClient();
  const controller = useRef<AbortController | null>(null);
  useEffect(() => {
    const requestController = new AbortController();
    controller.current = requestController;
    return () => requestController.abort();
  }, []);
  const canSave = row ? !!dataSource.updateRow : !!dataSource.createRow;
  const unsupportedMessage = `This data source does not support ${row ? 'editing' : 'creating'} rows.`;
  const mutation = useMutation({
    ...(row ? { retry: false } : {}),
    mutationFn: async (values: DashboardRow) => {
      try {
        if (row) {
          if (!dataSource.updateRow) throw new Error(unsupportedMessage);
          const rowId = row[schema.rowIdField];
          if (rowId === undefined) throw new Error('The selected row has no stable ID.');
          await dataSource.updateRow(dashboardId, rowId, values, controller.current!.signal);
          return;
        }
        if (!dataSource.createRow) throw new Error(unsupportedMessage);
        return await dataSource.createRow(dashboardId, values, controller.current!.signal);
      } catch (error) {
        throw error instanceof Error ? error : new Error(String(error));
      }
    },
    onSuccess: async createdRow => {
      if (controller.current!.signal.aborted) return;
      const queryKey = dashboardQueryKey(dataSource, dashboardId);
      if (row || dataSource.pagination?.mode === 'page') {
        await client.cancelQueries({ queryKey });
        if (controller.current!.signal.aborted) return;
        await client.invalidateQueries({ queryKey });
      } else if (createdRow) {
        client.setQueryData<DashboardSnapshot>(dashboardRequestQueryKey(dataSource, dashboardId, {}), previous =>
          previous ? { ...previous, rows: [...previous.rows, createdRow] } : previous);
      }
      if (!controller.current!.signal.aborted) onSuccess();
    },
  });
  return { mutation, canSave, unsupportedMessage };
}
