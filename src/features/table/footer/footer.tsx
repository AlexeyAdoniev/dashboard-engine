import type { ComponentProps } from 'react';
import { useDashboardDependencies } from '../../context';
import { useDashboardQuery } from '../../use-dashboard-query';
import { TableFooter, TableRow as FooterRow, TableCell } from '../../../components/ui/table';
import { formatNumber } from '../cell-renderers/formatting';

export type DashboardFooterProps = ComponentProps<'tfoot'>;
export function DashboardFooter({ children, ...props }: DashboardFooterProps) {
  const { data } = useDashboardQuery();
  const { isRowActionsEnabled } = useDashboardDependencies();
  const aggregates = data?.aggregates;
  if (!data || !aggregates) return null;
  return <TableFooter {...props}>
    <FooterRow>
      {isRowActionsEnabled ? <TableCell /> : null}
      {data.schema.columns.map(column => {
        const value = Object.hasOwn(aggregates, column.id) ? aggregates[column.id] : null;
        const content = typeof value === 'number'
          ? formatNumber(value, column.type === 'number' ? column.options : undefined)
          : value;
        return <TableCell key={column.id}>{content}</TableCell>;
      })}</FooterRow>
    {children}
  </TableFooter>;
}
