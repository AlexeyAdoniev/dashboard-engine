import type { ReactNode } from 'react';
import type { DashboardColumn } from '../../contracts';

export interface InputProps {
  id: string;
  column: DashboardColumn;
  /** Raw text preserves empty and intermediate number edits until submission. */
  value: string;
  onChange: (value: string) => void;
  isRequired: boolean;
}
export interface InputRegistry {
  text?: ((props: InputProps) => ReactNode) | undefined;
  number?: ((props: InputProps) => ReactNode) | undefined;
  status?: ((props: InputProps) => ReactNode) | undefined;
}
const inputClassName = 'w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-sm';
export const defaultInputs: InputRegistry = {
  text: ({ id, value, onChange, isRequired }) => <input id={id} type="text" className={inputClassName}
    value={value} required={isRequired} onChange={event => onChange(event.currentTarget.value)} />,
  number: ({ id, value, onChange, isRequired }) => <input id={id} type="number" step="any" className={inputClassName}
    value={value} required={isRequired} onChange={event => onChange(event.currentTarget.value)} />,
};
