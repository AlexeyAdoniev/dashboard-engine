import type { ReactNode } from 'react';
import type { DashboardColumn, DashboardRow } from '../../contracts';
import type { RendererRegistry } from '../cell-renderers/renderers';
import * as Ui from '../../../components/ui/table';

export interface CellProps {
  value: string | number;
  row: DashboardRow;
  column: DashboardColumn;
  renderers: RendererRegistry;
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
