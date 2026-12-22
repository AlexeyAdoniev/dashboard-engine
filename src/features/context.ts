import { createContext, useContext } from 'react';
import type { DashboardDataSource } from './contracts';
import type { RendererRegistry } from './table/cell-renderers/renderers';
import type { InputRegistry } from './form/input-renderers/inputs';
import type { DashboardSlots } from './table/slots';

export interface Dependencies {
  dataSource: DashboardDataSource;
  dashboardId: string;
  inputs: InputRegistry;
  renderers: RendererRegistry;
  slots: Partial<DashboardSlots>;
  isRowActionsEnabled: boolean;
}

export const DependenciesContext = createContext<Dependencies | null>(null);
export const useDashboardDependencies = () => requireContext(useContext(DependenciesContext));

export function requireContext<T>(value: T | null): T {
  if (value === null) throw new Error('Dashboard hooks must be used inside Dashboard.Root');
  return value;
}
