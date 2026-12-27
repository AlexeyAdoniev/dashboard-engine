import { FlexRender, type HeaderGroup } from '@tanstack/react-table';
import type { DashboardRow } from '../../contracts';
import type { DashboardTableFeatures } from '../table-config';
import * as Ui from '../../../components/ui/table';

export interface HeaderProps {
  headerGroups: HeaderGroup<DashboardTableFeatures, DashboardRow>[];
  isRowActionsEnabled?: boolean;
}

export function Header({ headerGroups, isRowActionsEnabled = false }: HeaderProps) {
  return <Ui.TableHeader>{headerGroups.map(group => (
    <Ui.TableRow key={group.id}>
      {isRowActionsEnabled ? <Ui.TableHead></Ui.TableHead> : null}
      {group.headers.map(header => {
        const canSort = !header.isPlaceholder && header.column.getCanSort();
        const direction = header.column.getIsSorted();
        return <Ui.TableHead key={header.id} colSpan={header.colSpan}
          aria-sort={canSort ? direction === 'asc' ? 'ascending' : direction === 'desc' ? 'descending' : 'none' : undefined}>
          {header.isPlaceholder ? null : canSort ? <button type="button"
            className="inline-flex cursor-pointer items-center gap-2 rounded focus-visible:outline-2 focus-visible:outline-offset-2"
            onClick={header.column.getToggleSortingHandler()}>
            <FlexRender header={header} />
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
              {direction !== 'desc' ? <path d="M4 13V3m-3 3 3-3 3 3" /> : null}
              {direction !== 'asc' ? <path d="M12 3v10m-3-3 3 3 3-3" /> : null}
            </svg>
          </button> : <FlexRender header={header} />}
        </Ui.TableHead>;
      })}</Ui.TableRow>
  ))}</Ui.TableHeader>;
}
