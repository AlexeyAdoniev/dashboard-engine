import type { ComponentType, ReactNode } from 'react';
import { FlexRender, type HeaderGroup, type Row } from '@tanstack/react-table';
import type { DashboardColumn, DashboardRow } from './contracts';
import type { RendererRegistry } from './renderers';
import type { DashboardTableFeatures } from './model';
import * as Ui from './components/ui/table';

export interface HeaderProps {
  headerGroups: HeaderGroup<DashboardTableFeatures, DashboardRow>[];
  isRowActionsEnabled?: boolean;
}
export interface VirtualBodyLayout {
  paddingTopPx: number;
  paddingBottomPx: number;
  columnCount: number;
  startIndex: number;
  measureElement: (element: HTMLTableRowElement | null) => void;
}
export interface BodyProps {
  virtualization?: VirtualBodyLayout;
  selectionName?: string;
  rows: Row<DashboardTableFeatures, DashboardRow>[];
  RowComponent: ComponentType<RowProps>;
  CellComponent: ComponentType<CellProps>;
  renderers: RendererRegistry;
}
export interface RowProps {
  virtualIndex?: number;
  measureElement?: (element: HTMLTableRowElement | null) => void;
  selectionName?: string;
  row: Row<DashboardTableFeatures, DashboardRow>;
  CellComponent: ComponentType<CellProps>;
  renderers: RendererRegistry;
}
export interface CellProps {
  value: string | number;
  row: DashboardRow;
  column: DashboardColumn;
  renderers: RendererRegistry;
}
function Spinner() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none"
    className="size-4 shrink-0 motion-safe:animate-spin">
    <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="3" className="opacity-25" />
    <path d="M12 3a9 9 0 0 1 9 9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
  </svg>;
}
export interface ReloadButtonProps { isFetching: boolean; onReload: () => void }
export function ReloadButton({ isFetching, onReload }: ReloadButtonProps) {
  return <button type="button" onClick={onReload} disabled={isFetching} aria-busy={isFetching}
    className="inline-flex items-center gap-2 rounded-md border px-3 py-2 focus-visible:outline-2 disabled:opacity-50">
    {isFetching ? <Spinner /> : null}Reload
  </button>;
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
export function Header({ headerGroups, isRowActionsEnabled = false }: HeaderProps) {
  return <Ui.TableHeader>{headerGroups.map(group => (
    <Ui.TableRow key={group.id}>
      {isRowActionsEnabled ? <Ui.TableHead>Row actions <span className="text-xs">(beta)</span></Ui.TableHead> : null}
      {group.headers.map(header => (
        <Ui.TableHead key={header.id} colSpan={header.colSpan}>
          {header.isPlaceholder ? null : <FlexRender header={header} />}
        </Ui.TableHead>
      ))}</Ui.TableRow>
  ))}</Ui.TableHeader>;
}
export function Body({ rows, RowComponent, virtualization, ...props }: BodyProps) {
  return <Ui.TableBody>
    {virtualization ? <Spacer heightPx={virtualization.paddingTopPx} columnCount={virtualization.columnCount} /> : null}
    {rows.map((row, index) => <RowComponent key={row.id} row={row}
      {...(virtualization ? { virtualIndex: virtualization.startIndex + index, measureElement: virtualization.measureElement } : {})}
      {...props} />)}
    {virtualization ? <Spacer heightPx={virtualization.paddingBottomPx} columnCount={virtualization.columnCount} /> : null}
  </Ui.TableBody>;
}
function Spacer({ heightPx, columnCount }: { heightPx: number; columnCount: number }) {
  return heightPx > 0 ? <tr aria-hidden="true" data-slot="virtual-spacer" style={{ height: heightPx, border: 0 }}>
    <td colSpan={columnCount} style={{ height: heightPx, padding: 0, border: 0 }} />
  </tr> : null;
}
export function TableRow({ row, CellComponent, selectionName, virtualIndex, measureElement, ...props }: RowProps) {
  const canSelect = row.getCanSelect();
  const isSelected = row.getIsSelected();
  return <Ui.TableRow ref={measureElement} data-index={virtualIndex} data-row-id={row.id} aria-selected={canSelect ? isSelected : undefined}
    className={isSelected ? 'bg-blue-50 hover:bg-blue-50' : undefined}>
    {canSelect ? <Ui.TableCell>
      <input type="radio" name={selectionName} aria-label={`Select row ${row.id}`} checked={isSelected}
        onClick={() => { if (isSelected) row.toggleSelected(false); }}
        onKeyDown={event => {
          if (event.key === ' ' && isSelected) {
            event.preventDefault();
            row.toggleSelected(false);
          }
        }}
        onChange={row.getToggleSelectedHandler()} className="size-5 accent-blue-600 focus-visible:outline-2" />
    </Ui.TableCell> : null}
    {row.getAllCells().map(cell => (
      <CellComponent key={cell.id} value={cell.getValue<string | number>()} row={row.original}
        column={cell.column.columnDef.meta!.dashboardColumn} {...props} />
    ))}</Ui.TableRow>;
}
export function Cell({ value, column, renderers }: CellProps) {
  let content: ReactNode;
  switch (column.type) {
    case 'text': content = renderers.text({ value: value as string, options: undefined }); break;
    case 'number': content = renderers.number({ value: value as number, options: column.options }); break;
    case 'date': content = renderers.date({ value: value as string, options: column.options }); break;
    case 'status': content = renderers.status({ value: value as string, options: column.options }); break;
  }
  return <Ui.TableCell>{content}</Ui.TableCell>;
}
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
export const defaultSlots: DashboardSlots = { Header, Body, Row: TableRow, Cell, Loading, Empty, Error: RequestError };
