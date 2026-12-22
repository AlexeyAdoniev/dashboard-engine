import { useDashboardSchema } from '../../use-dashboard-query';
import { useDashboardTable } from '../../table/context';
import { getFilterColumns } from './filtering';

export function useFilter() {
  const schema = useDashboardSchema();
  const table = useDashboardTable();
  return {
    hasFilterColumns: getFilterColumns(schema).length > 0,
    value: table.state.globalFilter ?? '',
    setValue: (value: string) => table.setGlobalFilter(value),
  };
}
