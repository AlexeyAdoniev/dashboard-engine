import type { ComponentType } from 'react';
import type { Row } from '@tanstack/react-table';
import type { DashboardRow } from '../../contracts';
import type { RendererRegistry } from '../cell-renderers/renderers';
import type { DashboardTableFeatures } from '../table-config';
import type { RowProps } from './row';
import type { CellProps } from './cell';
import * as Ui from '../../../components/ui/table';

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
