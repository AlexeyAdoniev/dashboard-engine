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
  /** Searchable column IDs; only text, number and status columns participate. */
  searchColumns?: readonly string[];
}
export type AggregateValue = string | number | null;
/** API-calculated values keyed by column ID, not field name. */
export type DashboardAggregates = Readonly<Record<string, AggregateValue>>;
export interface DashboardSnapshot {
  schema: DashboardSchema;
  rows: readonly DashboardRow[];
  aggregates?: DashboardAggregates;
}
export interface DashboardDataSource {
  /** Stable, non-secret identity including any tenant/auth scope. */
  cacheIdentity: string;
  getDashboard(dashboardId: string, signal: AbortSignal): Promise<DashboardSnapshot>;
}
export class DashboardRequestError extends Error {
  override name = 'DashboardRequestError';
  constructor(message: string, public readonly code?: string, options?: ErrorOptions) {
    super(message, options);
  }
}
export const dashboardQueryKey = (source: DashboardDataSource, dashboardId: string) =>
  ['dashboard', source.cacheIdentity, dashboardId] as const;
