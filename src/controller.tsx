import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { useTable, type ReactTable } from '@tanstack/react-table';
import { useStore } from 'zustand';
import { dashboardQueryKey, type DashboardDataSource, type DashboardRow, type DashboardSnapshot } from './contracts';
import { createColumns, dashboardTableFeatures, type DashboardTableFeatures } from './model';
import { defaultRenderers, type RendererRegistry } from './renderers';
import { createDashboardStore, type DashboardStore, type DashboardUiState } from './store';
import type { DashboardSlots } from './presentation';

export interface DashboardRootProps {
  dataSource: DashboardDataSource;
  dashboardId: string;
  store?: DashboardStore;
  /** When supplied, locale is controlled, and is never copied into the store. */
  locale?: string | undefined;
  onLocaleChange?: (locale: string | undefined) => void;
  renderers?: Partial<RendererRegistry>;
  slots?: Partial<DashboardSlots>;
  children?: ReactNode;
}
interface Dependencies {
  store: DashboardStore;
  locale: string | undefined;
  setLocale: (locale: string | undefined) => void;
  renderers: RendererRegistry;
  slots: Partial<DashboardSlots>;
}
const DependenciesContext = createContext<Dependencies | null>(null);
const StoreContext = createContext<DashboardStore | null>(null);
const ignoreLocaleChange = () => {};
const QueryContext = createContext<UseQueryResult<DashboardSnapshot, Error> | null>(null);
const TableContext = createContext<ReactTable<DashboardTableFeatures, DashboardRow> | null>(null);
const emptyRows: DashboardRow[] = [];
const emptyColumns: ReturnType<typeof createColumns> = [];

export function DashboardRoot(props: DashboardRootProps) {
  const [internalStore] = useState(createDashboardStore);
  const store = props.store ?? internalStore;
  const storedLocale = useStore(store, state => state.locale);
  const isLocaleControlled = Object.hasOwn(props, 'locale');
  const query = useQuery({
    queryKey: dashboardQueryKey(props.dataSource, props.dashboardId),
    queryFn: ({ signal }) => props.dataSource.getDashboard(props.dashboardId, signal),
  });
  const columns = useMemo(() => query.data ? createColumns(query.data.schema.columns) : emptyColumns, [query.data]);
  const table = useTable({
    features: dashboardTableFeatures,
    data: query.data?.rows ?? emptyRows,
    columns,
    getRowId: row => row[query.data!.schema.rowIdField] as string,
  });
  const locale = isLocaleControlled ? props.locale : storedLocale;
  const setLocale = isLocaleControlled ? (props.onLocaleChange ?? ignoreLocaleChange) : store.getState().setLocale;
  const dependencies = useMemo<Dependencies>(() => ({
    store, locale, setLocale,
    renderers: { ...defaultRenderers, ...props.renderers },
    slots: props.slots ?? {},
  }), [store, locale, setLocale, props.renderers, props.slots]);
  return (
    <StoreContext.Provider value={store}>
      <DependenciesContext.Provider value={dependencies}>
        <QueryContext.Provider value={query}>
          <TableContext.Provider value={table}>{props.children}</TableContext.Provider>
        </QueryContext.Provider>
      </DependenciesContext.Provider>
    </StoreContext.Provider>
  );
}
function requireContext<T>(value: T | null): T {
  if (value === null) throw new Error('Dashboard hooks must be used inside Dashboard.Root');
  return value;
}
export const useDashboardDependencies = () => requireContext(useContext(DependenciesContext));
export const useDashboardQuery = () => requireContext(useContext(QueryContext));
export const useDashboardSchema = () => useDashboardQuery().data?.schema;
export const useDashboardRows = () => useDashboardQuery().data?.rows;
export const useDashboardTable = () => requireContext(useContext(TableContext));
export function useDashboardStatus() {
  const query = useDashboardQuery();
  return {
    status: query.status,
    isFetching: query.isFetching,
    error: query.error,
    refetch: query.refetch,
  };
}
export function useDashboardUiStore<T>(selector: (state: DashboardUiState) => T): T {
  return useStore(requireContext(useContext(StoreContext)), selector);
}
export function useDashboardLocale() {
  const { locale, setLocale } = useDashboardDependencies();
  return { locale, setLocale };
}
