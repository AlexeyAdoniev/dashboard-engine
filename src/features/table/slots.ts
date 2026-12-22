import type { ComponentType } from 'react';
import { Header, type HeaderProps } from './parts/header';
import { Body, type BodyProps } from './parts/body';
import { TableRow, type RowProps } from './parts/row';
import { Cell, type CellProps } from './parts/cell';
import { Loading, Empty, RequestError, type ErrorProps } from './states';

export interface DashboardSlots {
  Header: ComponentType<HeaderProps>;
  Body: ComponentType<BodyProps>;
  Row: ComponentType<RowProps>;
  Cell: ComponentType<CellProps>;
  Loading: ComponentType;
  Empty: ComponentType;
  Error: ComponentType<ErrorProps>;
}

export const defaultSlots: DashboardSlots = { Header, Body, Row: TableRow, Cell, Loading, Empty, Error: RequestError };
