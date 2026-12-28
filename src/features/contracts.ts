export type DashboardRow = Readonly<Record<string, string | number>>;
export type StatusVariant = 'neutral' | 'success' | 'warning' | 'danger';
export type NumberOptions = { maximumFractionDigits?: number } & (
  | { style?: 'decimal' | 'percent'; currency?: never }
  | { style: 'currency'; currency: string }
);
export interface DateOptions {
  format?: 'date' | 'datetime';
  timeZone?: string;
}
export interface StatusOptions {
  values: Readonly<Record<string, { label: string; variant: StatusVariant }>>;
}
interface BaseColumn {
  id: string;
  field: string;
  label: string;
}
export type DashboardColumn = BaseColumn & (
  | { type: 'text'; options?: never }
  | { type: 'number'; options?: NumberOptions }
  | { type: 'date'; options?: DateOptions }
  | { type: 'status'; options: StatusOptions }
);
export interface DashboardSchema {
  /** Contract marker only; no runtime migration is performed. */
  version: 1;
  dashboardId: string;
  title?: string;
  entity?: string;
  rowIdField: string;
  columns: readonly DashboardColumn[];
  /** Filterable column IDs; only text, number and status columns participate. */
  filterColumns?: readonly string[];
}
export type AggregateValue = string | number | null;
/** API-calculated values keyed by column ID, not field name. */
export type DashboardAggregates = Readonly<Record<string, AggregateValue>>;
export type DashboardRequest = {
  pagination?: { mode: 'page'; pageIndex: number; pageSize: number };
};
export type DashboardPaginationResult = { mode: 'page'; pageIndex: number; pageSize: number; totalRowCount: number };

export interface DashboardSnapshot {
  pagination?: DashboardPaginationResult;
  schema: DashboardSchema;
  rows: readonly DashboardRow[];
  aggregates?: DashboardAggregates;
}
export interface DashboardDataSource {
  /** Stable, non-secret identity including any tenant/auth scope. */
  cacheIdentity: string;
  /** Omit to load the complete dataset without pagination. */
  pagination?: { mode: 'page' };
  getDashboard(dashboardId: string, request: DashboardRequest, signal: AbortSignal): Promise<DashboardSnapshot>;
  /** Return a complete row, including its stable ID and server-owned fields. */
  createRow?(dashboardId: string, values: DashboardRow, signal: AbortSignal): Promise<DashboardRow>;
  /** Update editable field values by stable ID; preserve that ID and omitted server-owned fields. */
  updateRow?(dashboardId: string, rowId: string | number, values: DashboardRow, signal: AbortSignal): Promise<void>;
  /** Delete by the stable string/number value in schema.rowIdField. */
  deleteRow?(dashboardId: string, rowId: string | number, signal: AbortSignal): Promise<void>;
  /** Atomically delete all stable IDs or reject without deleting any rows. */
  deleteBulk?(dashboardId: string, rowIds: readonly (string | number)[], signal: AbortSignal): Promise<void>;
}
export class DashboardRequestError extends Error {
  override name = 'DashboardRequestError';
  constructor(message: string, public readonly code?: string, options?: ErrorOptions) {
    super(message, options);
  }
}
/** Prefix for cancellation and invalidation of every request in this dashboard scope. */
export const dashboardQueryKey = (source: DashboardDataSource, dashboardId: string) =>
  ['dashboard', source.cacheIdentity, dashboardId] as const;

/** Exact snapshot key; never write a page response to the dashboard prefix. */
export const dashboardRequestQueryKey = (source: DashboardDataSource, dashboardId: string, request: DashboardRequest) =>
  [...dashboardQueryKey(source, dashboardId), request.pagination ?? null] as const;
