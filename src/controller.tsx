import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { functionalUpdate, useTable, type ReactTable, type RowSelectionState } from '@tanstack/react-table';
import { useStore } from 'zustand';
import { dashboardQueryKey, type DashboardDataSource, type DashboardRow, type DashboardSnapshot } from './contracts';
import { createColumns, dashboardTableFeatures, getSearchColumns, type DashboardTableFeatures } from './model';
import { defaultRenderers, type RendererRegistry } from './renderers';
import { createDashboardStore, type DashboardStore, type DashboardUiState } from './store';
import { ReloadButton, type DashboardSlots } from './presentation';

export interface DashboardRootProps {
  dataSource: DashboardDataSource;
  dashboardId: string;
  store?: DashboardStore;
  /** When supplied, locale is controlled, and is never copied into the store. */
  locale?: string | undefined;
  onLocaleChange?: (locale: string | undefined) => void;
  renderers?: Partial<RendererRegistry>;
  slots?: Partial<DashboardSlots>;
  /** Beta: enable single-row selection for future row actions. */
  isRowActionsEnabled?: boolean;
  refetchOnWindowFocus?: boolean;
  children?: ReactNode;
}
interface Dependencies {
  store: DashboardStore;
  locale: string | undefined;
  setLocale: (locale: string | undefined) => void;
  renderers: RendererRegistry;
  slots: Partial<DashboardSlots>;
  isRowActionsEnabled: boolean;
}
const DependenciesContext = createContext<Dependencies | null>(null);
const StoreContext = createContext<DashboardStore | null>(null);
const ignoreLocaleChange = () => {};
const QueryContext = createContext<UseQueryResult<DashboardSnapshot, Error> | null>(null);
const TableContext = createContext<ReactTable<DashboardTableFeatures, DashboardRow> | null>(null);
const emptyRows: DashboardRow[] = [];
const emptyColumns: ReturnType<typeof createColumns> = [];
const emptySelection: RowSelectionState = {};

export function DashboardRoot(props: DashboardRootProps) {
  
  const [internalStore] = useState(createDashboardStore);
  const store = props.store ?? internalStore;
  const storedLocale = useStore(store, state => state.locale);
  const isLocaleControlled = Object.hasOwn(props, 'locale');
  const query = useQuery({
    queryKey: dashboardQueryKey(props.dataSource, props.dashboardId),
    queryFn: ({ signal }) => props.dataSource.getDashboard(props.dashboardId, signal),
    refetchOnWindowFocus: props.refetchOnWindowFocus ?? true,
  });
  const reload = () => {
    void query.refetch({ cancelRefetch: false });
  };
  const columns = useMemo(() => query.data ? createColumns(query.data.schema.columns) : emptyColumns, [query.data]);
  const searchColumns = useMemo(() => getSearchColumns(query.data?.schema), [query.data]);
  const isRowActionsEnabled = props.isRowActionsEnabled ?? false;
  const selectionScope = JSON.stringify([props.dataSource.cacheIdentity, props.dashboardId, query.data?.schema.rowIdField]);
  const [selection, setSelection] = useState<{ scope: string; ids: RowSelectionState }>(() => ({
    scope: selectionScope, ids: emptySelection,
  }));
  const rowSelection = useMemo(() => {
    if (!isRowActionsEnabled || selection.scope !== selectionScope || !query.data) return emptySelection;
    const selectedId = Object.keys(selection.ids).find(id => selection.ids[id]);
    return selectedId !== undefined && query.data.rows.some(row => String(row[query.data!.schema.rowIdField]) === selectedId)
      ? selection.ids : emptySelection;
  }, [isRowActionsEnabled, selection, selectionScope, query.data]);
  // Prune removed IDs so a later snapshot cannot silently reselect a reintroduced row.
  useEffect(() => {
    setSelection(previous => previous.scope === selectionScope && previous.ids === rowSelection
      ? previous : { scope: selectionScope, ids: rowSelection });
  }, [selectionScope, rowSelection]);
  const table = useTable({
    features: dashboardTableFeatures,
    data: query.data?.rows ?? emptyRows,
    columns,
    getRowId: row => String(row[query.data!.schema.rowIdField]),
    getColumnCanGlobalFilter: column => searchColumns.some(searchColumn => searchColumn.id === column.id),
    globalFilterFn: (row, columnId, filterValue: string) => {
      const column = searchColumns.find(searchColumn => searchColumn.id === columnId);
      if (!column) return false;
      const value = String(row.original[column.field]);
      const search = filterValue.toLowerCase();
      return value.toLowerCase().includes(search)
        || (column.type === 'status' && !!column.options.values[value]?.label.toLowerCase().includes(search));
    },
    enableRowSelection: isRowActionsEnabled,
    enableMultiRowSelection: false,
    enableSubRowSelection: false,
    enableRowRangeSelection: false,
    state: { rowSelection },
    onRowSelectionChange: updater => setSelection({
      scope: selectionScope, ids: functionalUpdate(updater, rowSelection),
    }),
  });
  const locale = isLocaleControlled ? props.locale : storedLocale;
  const setLocale = isLocaleControlled ? (props.onLocaleChange ?? ignoreLocaleChange) : store.getState().setLocale;
  const dependencies = useMemo<Dependencies>(() => ({
    store, locale, setLocale,
    renderers: { ...defaultRenderers, ...props.renderers },
    slots: props.slots ?? {},
    isRowActionsEnabled,
  }), [store, locale, setLocale, props.renderers, props.slots, isRowActionsEnabled]);
  return (
    <StoreContext.Provider value={store}>
      <DependenciesContext.Provider value={dependencies}>
        <QueryContext.Provider value={query}>
          <TableContext.Provider value={table}>
            <ReloadButton isFetching={query.isFetching} onReload={reload} />
            {props.children}
          </TableContext.Provider>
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
/** Beta: the selected loaded row, or undefined; selection is local to this Root. */
export function useDashboardRowActions() {
  const table = useDashboardTable();
  return {
    selectedRow: table.getSelectedRowModel().rows[0]?.original,
    clearSelection: () => table.resetRowSelection(true),
  };
}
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
