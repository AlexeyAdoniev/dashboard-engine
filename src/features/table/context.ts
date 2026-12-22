import { createContext, useContext } from 'react';
import type { ReactTable } from '@tanstack/react-table';
import type { DashboardRow } from '../contracts';
import { requireContext } from '../context';
import type { DashboardTableFeatures } from './table-config';

export const TableContext = createContext<ReactTable<DashboardTableFeatures, DashboardRow> | null>(null);
export const useDashboardTable = () => requireContext(useContext(TableContext));
