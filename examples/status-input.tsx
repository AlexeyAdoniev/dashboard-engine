import type { InputProps } from '../src';

export function nativeStatusInput({ id, column, value, onChange, isRequired }: InputProps) {
  if (column.type !== 'status') return null;
  return <select id={id} className="w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-sm"
    value={value} required={isRequired} onChange={event => onChange(event.currentTarget.value)}>
    <option value="" disabled>Select status</option>
    {Object.entries(column.options.values).map(([code, status]) => (
      <option key={code} value={code}>{status.label}</option>
    ))}
  </select>;
}
