import type { ComponentProps } from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

// Local shadcn-style primitives: native semantics, consumer-owned styling.
export function Table({ className, containerProps, ...props }: ComponentProps<'table'> & { containerProps?: ComponentProps<'div'> }) {
  return <div className="relative w-full overflow-auto" {...containerProps}><table className={twMerge(clsx('w-full caption-bottom text-sm', className))} {...props} /></div>;
}
export function TableHeader({ className, style, ...props }: ComponentProps<'thead'>) {
  return <thead className={twMerge(clsx('[&_tr]:border-b', className))}
    style={{ position: 'sticky', top: 0, zIndex: 1, background: 'var(--dashboard-table-header-background, white)', ...style }} {...props} />;
}
export function TableBody({ className, ...props }: ComponentProps<'tbody'>) {
  return <tbody className={twMerge(clsx('[&_tr:last-child]:border-0', className))} {...props} />;
}
export function TableFooter({ className, style, ...props }: ComponentProps<'tfoot'>) {
  return <tfoot className={twMerge(clsx('border-t bg-[#e3f0fc] font-medium [&>tr]:last:border-b-0', className))}
    style={{ position: 'sticky', bottom: 0, zIndex: 1, background: 'var(--dashboard-table-footer-background, #e3f0fc)', ...style }} {...props} />;
}
export function TableRow({ className, ...props }: ComponentProps<'tr'>) {
  return <tr className={twMerge(clsx('border-b transition-colors hover:bg-slate-50', className))} {...props} />;
}
export function TableHead({ className, ...props }: ComponentProps<'th'>) {
  return <th scope="col" className={twMerge(clsx('h-12 px-4 text-left align-middle font-medium text-slate-600', className))} {...props} />;
}
export function TableCell({ className, ...props }: ComponentProps<'td'>) {
  return <td className={twMerge(clsx('p-4 align-middle', className))} {...props} />;
}
