import type { ReactNode } from 'react';
import { cva } from 'class-variance-authority';
import type { DateOptions, NumberOptions, StatusOptions } from '../../contracts';
import { formatDate, formatNumber } from './formatting';

export interface RendererProps<Value, Options> {
  value: Value;
  options: Options;
  locale?: string | undefined;
}
export interface RendererRegistry {
  text: (props: RendererProps<string, undefined>) => ReactNode;
  number: (props: RendererProps<number, NumberOptions | undefined>) => ReactNode;
  date: (props: RendererProps<string, DateOptions | undefined>) => ReactNode;
  status: (props: RendererProps<string, StatusOptions>) => ReactNode;
}
const badgeVariants = cva('inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium', {
  variants: {
    variant: {
      neutral: 'border-slate-200 bg-slate-100 text-slate-800',
      success: 'border-emerald-200 bg-emerald-50 text-emerald-800',
      warning: 'border-amber-200 bg-amber-50 text-amber-900',
      danger: 'border-red-200 bg-red-50 text-red-800',
    },
  },
});
export const defaultRenderers: RendererRegistry = {
  text: ({ value }) => value,
  number: ({ value, options, locale }) => formatNumber(value, options, locale),
  date: ({ value, options, locale }) => formatDate(value, options, locale),
  status: ({ value, options }) => {
    const status = options.values[value]!;
    return <span className={badgeVariants({ variant: status.variant })}>{status.label}</span>;
  },
};
