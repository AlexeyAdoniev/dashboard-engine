import type { ComponentProps } from 'react';
import type { DashboardColumn } from '../contracts';
import { Table } from '../../components/ui/table';

interface TableLayoutProps extends Pick<ComponentProps<'table'>, 'children' | 'aria-label' | 'aria-busy'> {
  isVirtualized: boolean;
  isRowActionsEnabled: boolean;
  columns: readonly DashboardColumn[];
}

export function TableLayout({ isVirtualized, isRowActionsEnabled, columns, children, ...props }: TableLayoutProps) {
  return <Table {...props}
    style={isVirtualized ? { tableLayout: 'fixed', width: '100%', overflowWrap: 'anywhere' } : undefined}
    containerProps={{ style: { overflow: 'visible' } }}>
    {isVirtualized ? <colgroup>
      {isRowActionsEnabled ? <col style={{ width: 48 }} /> : null}
      {columns.map(column => <col key={column.id} />)}
    </colgroup> : null}
    {children}
  </Table>;
}
