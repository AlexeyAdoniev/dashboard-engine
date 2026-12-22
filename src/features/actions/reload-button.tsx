import { Spinner } from '../../components/spinner';

export interface ReloadButtonProps { isFetching: boolean; onReload: () => void }
export function ReloadButton({ isFetching, onReload }: ReloadButtonProps) {
  return <button type="button" onClick={onReload} disabled={isFetching} aria-busy={isFetching}
    className="inline-flex items-center gap-2 rounded-md border px-3 py-2 focus-visible:outline-2 disabled:opacity-50">
    {isFetching ? <Spinner /> : null}Reload
  </button>;
}
