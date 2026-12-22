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
      {group.headers.map(header => (
        <Ui.TableHead key={header.id} colSpan={header.colSpan}>
          {header.isPlaceholder ? null : <FlexRender header={header} />}
        </Ui.TableHead>
      ))}</Ui.TableRow>
  ))}</Ui.TableHeader>;
}
