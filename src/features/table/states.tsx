import { Spinner } from '../../components/spinner';

export interface ErrorProps { error: Error; onRetry: () => void }

export function Loading() {
  return <div role="status" className="flex items-center gap-2 p-6 text-sm text-slate-600">
    <Spinner />Loading dashboard…
  </div>;
}
export function Empty() {
  return <div role="status" className="p-6 text-sm text-slate-600">No records to display.</div>;
}
export function RequestError({ error, onRetry }: ErrorProps) {
  return <div role="alert" className="space-y-3 p-6 text-sm text-red-800">
    <p>{error.message}</p>
    <button type="button" onClick={onRetry} className="rounded-md border px-3 py-2 focus-visible:outline-2">Retry</button>
  </div>;
}
