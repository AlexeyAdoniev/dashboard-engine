import { useId, useState, type FormEvent } from 'react';
import type { DashboardColumn, DashboardRow, DashboardSchema } from '../contracts';
import { useDashboardDependencies } from '../context';
import type { InputRegistry } from './input-renderers/inputs';
import { useEntityMutation } from './use-entity-mutation';
import { getValues } from './values';

function getInput(inputs: InputRegistry, column: DashboardColumn) {
  return column.type !== 'date' ? inputs[column.type] : undefined;
}
export interface EntityFormProps {
  schema: DashboardSchema;
  /** When provided, edit this row rather than creating a new row. */
  row?: DashboardRow;
  onCancel: () => void;
  onSuccess: () => void;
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
