import { useDashboardDependencies } from '../context';
import { getLastPageIndex, pageSizeOptions } from './logic';
import { useDashboardPagination } from './use-pagination';

export function DashboardPagination() {
  const { dataSource } = useDashboardDependencies();
  const { pageIndex, pageSize, totalRowCount, isFetching, setPageIndex, setPageSize } = useDashboardPagination();
  if (dataSource.pagination?.mode !== 'page') return null;
  const lastPageIndex = totalRowCount === undefined ? 0 : getLastPageIndex(totalRowCount, pageSize);
  const canGoPrevious = !isFetching && pageIndex > 0;
  const canGoNext = !isFetching && totalRowCount !== undefined && pageIndex < lastPageIndex;
  const status = totalRowCount === undefined ? 'Loading results' : totalRowCount === 0 ? '0 results'
    : `Page ${pageIndex + 1} of ${lastPageIndex + 1} · ${totalRowCount} results`;
  return <nav aria-label="Pagination" className="flex flex-wrap items-center gap-3 border-t p-4 text-sm">
    <button type="button" disabled={!canGoPrevious} onClick={() => setPageIndex(0)}>First</button>
    <button type="button" disabled={!canGoPrevious} onClick={() => setPageIndex(pageIndex - 1)}>Previous</button>
    <span role="status" aria-live="polite" aria-atomic="true">{status}{isFetching ? ' · Loading page' : ''}</span>
    <button type="button" disabled={!canGoNext} onClick={() => setPageIndex(pageIndex + 1)}>Next</button>
    <button type="button" disabled={!canGoNext} onClick={() => setPageIndex(lastPageIndex)}>Last</button>
    <label className="flex items-center gap-2">Rows per page
      <select value={pageSize} disabled={isFetching} onChange={event => setPageSize(Number(event.currentTarget.value))}
        className="rounded-md border px-2 py-1 disabled:opacity-50">
        {pageSizeOptions.map(size => <option key={size} value={size}>{size}</option>)}
      </select>
    </label>
    <span>Filtering and sorting apply only to this page.</span>
  </nav>;
}
