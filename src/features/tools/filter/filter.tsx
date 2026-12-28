import { useDashboardPagination } from '../../pagination/use-pagination';
import { useFilter } from './use-filter';

export function Filter() {
  const { hasFilterColumns, value, setValue } = useFilter();
  const { isPageMode } = useDashboardPagination();
  const label = isPageMode ? 'Filter this page' : 'Filter rows';
  if (!hasFilterColumns) return null;
  return <input type="search" aria-label={label} placeholder={`${label}…`}
    className="mx-4 mb-3 rounded-md border px-3 py-2 text-sm"
    value={value} onChange={event => setValue(event.currentTarget.value)} />;
}
