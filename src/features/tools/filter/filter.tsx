import { useFilter } from './use-filter';

export function Filter() {
  const { hasFilterColumns, value, setValue } = useFilter();
  if (!hasFilterColumns) return null;
  return <input type="search" aria-label="Filter rows" placeholder="Filter rows…"
    className="mx-4 mb-3 rounded-md border px-3 py-2 text-sm"
    value={value} onChange={event => setValue(event.currentTarget.value)} />;
}
