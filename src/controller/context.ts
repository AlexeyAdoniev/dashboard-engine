import { createContext } from 'react';
import type { UseQueryResult } from '@tanstack/react-query';
import type { ReactTable } from '@tanstack/react-table';
import type { DashboardDataSource, DashboardRow, DashboardSnapshot } from '../contracts';
import type { DashboardTableFeatures } from '../model';
import type { RendererRegistry } from '../renderers';
import type { InputRegistry } from '../inputs';
import type { DashboardSlots } from '../presentation';

export interface Dependencies {
  dataSource: DashboardDataSource;
  dashboardId: string;
  inputs: InputRegistry;
  renderers: RendererRegistry;
  slots: Partial<DashboardSlots>;
  isRowActionsEnabled: boolean;
}

export const DependenciesContext = createContext<Dependencies | null>(null);
export const QueryContext = createContext<UseQueryResult<DashboardSnapshot, Error> | null>(null);
export const TableContext = createContext<ReactTable<DashboardTableFeatures, DashboardRow> | null>(null);

export function requireContext<T>(value: T | null): T {
  if (value === null) throw new Error('Dashboard hooks must be used inside Dashboard.Root');
  return value;
}
