import type { ComponentType } from 'react';
import type { Row } from '@tanstack/react-table';
import type { DashboardRow } from '../../contracts';
import type { RendererRegistry } from '../cell-renderers/renderers';
import type { DashboardTableFeatures } from '../table-config';
import type { CellProps } from './cell';
import * as Ui from '../../../components/ui/table';

export interface RowProps {
  virtualIndex?: number;
  measureElement?: (element: HTMLTableRowElement | null) => void;
  selectionName?: string;
  row: Row<DashboardTableFeatures, DashboardRow>;
  CellComponent: ComponentType<CellProps>;
  renderers: RendererRegistry;
}

export function TableRow({ row, CellComponent, selectionName, virtualIndex, measureElement, ...props }: RowProps) {
  const canSelect = row.getCanSelect();
  const isSelected = row.getIsSelected();
  return <Ui.TableRow ref={measureElement} data-index={virtualIndex} data-row-id={row.id} aria-selected={canSelect ? isSelected : undefined}
    className={isSelected ? 'bg-blue-50 hover:bg-blue-50' : undefined}>
    {canSelect ? <Ui.TableCell>
      <input type="checkbox" name={selectionName} aria-label={`Select row ${row.id}`} checked={isSelected}
        onChange={row.getToggleSelectedHandler()} className="size-5 accent-blue-600 focus-visible:outline-2" />
    </Ui.TableCell> : null}
    {row.getAllCells().map(cell => (
      <CellComponent key={cell.id} value={cell.getValue<string | number>()} row={row.original}
        column={cell.column.columnDef.meta!.dashboardColumn} {...props} />
    ))}</Ui.TableRow>;
}
