import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { dashboardQueryKey, type DashboardColumn, type DashboardRow, type DashboardSchema, type DashboardSnapshot } from './contracts';
import { useDashboardDependencies } from './controller';
import type { InputRegistry } from './inputs';

function getInput(inputs: InputRegistry, column: DashboardColumn) {
  return column.type !== 'date' ? inputs[column.type] : undefined;
}
function getValues(columns: readonly DashboardColumn[], draft: ReadonlyMap<string, string>): DashboardRow {
  return Object.fromEntries(columns.map(column => {
    const value = draft.get(column.field) ?? '';
    if (value.trim() === '') throw new Error(`${column.label} is required.`);
    if (column.type === 'number' && !Number.isFinite(Number(value))) throw new Error(`${column.label} must be a number.`);
    if (column.type === 'status' && !Object.hasOwn(column.options.values, value)) throw new Error(`${column.label} must be a listed status.`);
    return [column.field, column.type === 'number' ? Number(value) : value];
  }));
}
export interface EntityFormProps {
  schema: DashboardSchema;
  /** When provided, edit this row rather than creating a new row. */
  row?: DashboardRow;
  onCancel: () => void;
  onSuccess: () => void;
}
function useEntityMutation(schema: DashboardSchema, row: DashboardRow | undefined, onSuccess: () => void) {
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
      if (row) {
        await client.cancelQueries({ queryKey, exact: true });
        if (controller.current!.signal.aborted) return;
        await client.invalidateQueries({ queryKey, exact: true });
      } else if (createdRow) {
        client.setQueryData<DashboardSnapshot>(queryKey, previous =>
          previous ? { ...previous, rows: [...previous.rows, createdRow] } : previous);
      }
      if (!controller.current!.signal.aborted) onSuccess();
    },
  });
  return { mutation, canSave, unsupportedMessage };
}
/** Draft and mutation state deliberately stay below the table's controller. */
export function EntityForm({ schema, row, onCancel, onSuccess }: EntityFormProps) {
  const { inputs } = useDashboardDependencies();
  const { mutation, canSave, unsupportedMessage } = useEntityMutation(schema, row, onSuccess);
  const formId = useId();
  const [draft, setDraft] = useState<ReadonlyMap<string, string>>(() => new Map(
    Object.entries(row ?? {}).map(([field, value]) => [field, String(value)])),
  );
  const [validationError, setValidationError] = useState<Error | null>(null);
  const columns = schema.columns.filter(column => getInput(inputs, column) && (!row || column.field !== schema.rowIdField));
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (mutation.isPending) return;
    try {
      const values = getValues(columns, draft);
      setValidationError(null);
      mutation.mutate(values);
    } catch (error) {
      setValidationError(error instanceof Error ? error : new Error(String(error)));
    }
  };
  return <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col" aria-busy={mutation.isPending}>
    <fieldset disabled={mutation.isPending} className="min-h-0 flex-1 space-y-6 overflow-y-auto px-6 py-4">
      {columns.map(column => {
        const input = getInput(inputs, column)!;
        const id = `${formId}-${column.id}`;
        return <div key={column.id} className="space-y-2">
          <label htmlFor={id} className="block text-sm text-slate-600">{column.label}</label>
          {input({
            id, column, value: draft.get(column.field) ?? '', isRequired: true,
            onChange: value => setDraft(previous => new Map(previous).set(column.field, value)),
          })}
        </div>;
      })}
    </fieldset>
    {validationError || mutation.error ? <p role="alert" className="px-6 text-sm text-red-800">
      {(validationError ?? mutation.error)!.message}</p> : null}
    {!canSave ? <p className="px-6 text-sm">{unsupportedMessage}</p> : null}
    <div className="flex justify-end gap-3 border-t p-6">
      <button type="button" onClick={onCancel} className="rounded-md border px-4 py-2 text-sm">Cancel</button>
      <button type="submit" disabled={mutation.isPending || !canSave || columns.length === 0}
        className="rounded-md px-4 py-2 text-sm disabled:opacity-50"
        style={{ backgroundColor: 'var(--dashboard-accent, #2563eb)', color: 'var(--dashboard-accent-foreground, #fff)' }}>
        {mutation.isPending ? 'Saving…' : 'Save'}
      </button>
    </div>
  </form>;
}
export function EntityDrawer({ schema, onClose }: { schema: DashboardSchema; onClose: () => void }) {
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
      <h2 id={titleId} className="px-6 pt-6 pb-2 text-lg font-semibold">{schema.entity ? `New ${schema.entity}` : 'New entity'}</h2>
      <EntityForm schema={schema} onCancel={onClose} onSuccess={onClose} />
    </div>
  </dialog>;
}
