import type { ComponentType, ReactNode } from 'react';
import { FlexRender, type HeaderGroup, type Row } from '@tanstack/react-table';
import type { DashboardColumn, DashboardRow } from './contracts';
import type { RendererRegistry } from './renderers';
import type { DashboardTableFeatures } from './model';
import * as Ui from './components/ui/table';

export interface HeaderProps { headerGroups: HeaderGroup<DashboardTableFeatures, DashboardRow>[] }
export interface BodyProps {
  rows: Row<DashboardTableFeatures, DashboardRow>[];
  RowComponent: ComponentType<RowProps>;
  CellComponent: ComponentType<CellProps>;
  renderers: RendererRegistry;
  locale: string | undefined;
}
export interface RowProps {
  row: Row<DashboardTableFeatures, DashboardRow>;
  CellComponent: ComponentType<CellProps>;
  renderers: RendererRegistry;
  locale: string | undefined;
}
export interface CellProps {
  value: string | number;
  row: DashboardRow;
  column: DashboardColumn;
  renderers: RendererRegistry;
  locale: string | undefined;
}
export interface ErrorProps { error: Error; onRetry: () => void }
export interface DashboardSlots {
  Header: ComponentType<HeaderProps>;
  Body: ComponentType<BodyProps>;
  Row: ComponentType<RowProps>;
  Cell: ComponentType<CellProps>;
  Loading: ComponentType;
  Empty: ComponentType;
  Error: ComponentType<ErrorProps>;
}
export function Header({ headerGroups }: HeaderProps) {
  return <Ui.TableHeader>{headerGroups.map(group => (
    <Ui.TableRow key={group.id}>{group.headers.map(header => (
      <Ui.TableHead key={header.id} colSpan={header.colSpan}>
        {header.isPlaceholder ? null : <FlexRender header={header} />}
      </Ui.TableHead>
    ))}</Ui.TableRow>
  ))}</Ui.TableHeader>;
}
export function Body({ rows, RowComponent, ...props }: BodyProps) {
  return <Ui.TableBody>{rows.map(row => <RowComponent key={row.id} row={row} {...props} />)}</Ui.TableBody>;
}
export function TableRow({ row, CellComponent, ...props }: RowProps) {
  return <Ui.TableRow data-row-id={row.id}>{row.getAllCells().map(cell => (
    <CellComponent key={cell.id} value={cell.getValue<string | number>()} row={row.original}
      column={cell.column.columnDef.meta!.dashboardColumn} {...props} />
  ))}</Ui.TableRow>;
}
export function Cell({ value, column, renderers, locale }: CellProps) {
  let content: ReactNode;
  switch (column.type) {
    case 'text': content = renderers.text({ value: value as string, options: undefined, locale }); break;
    case 'number': content = renderers.number({ value: value as number, options: column.options, locale }); break;
    case 'date': content = renderers.date({ value: value as string, options: column.options, locale }); break;
    case 'status': content = renderers.status({ value: value as string, options: column.options, locale }); break;
  }
  return <Ui.TableCell>{content}</Ui.TableCell>;
}
export function Loading() {
  return <div role="status" className="p-6 text-sm text-slate-600">Loading dashboard…</div>;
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
export const defaultSlots: DashboardSlots = { Header, Body, Row: TableRow, Cell, Loading, Empty, Error: RequestError };
