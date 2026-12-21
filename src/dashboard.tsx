import { AutomaticDashboard } from './dashboard/automatic';
import { DashboardRoot } from './dashboard/root';
import { DashboardToolbar } from './dashboard/toolbar';
import { DashboardActions } from './dashboard/actions';
import { DashboardControl } from './dashboard/control';
import { ComposableTable } from './dashboard/table';
import { DashboardFooter } from './dashboard/footer';

export { DashboardToolbar } from './dashboard/toolbar';
export { DashboardActions } from './dashboard/actions';
export { DashboardControl, type DashboardControlProps } from './dashboard/control';
export { DashboardTable, type DashboardTableProps } from './dashboard/table';
export { DashboardFooter, type DashboardFooterProps } from './dashboard/footer';

export const Dashboard = Object.assign(AutomaticDashboard, {
  Root: DashboardRoot,
  Toolbar: DashboardToolbar,
  Actions: DashboardActions,
  Control: DashboardControl,
  Table: ComposableTable,
  Footer: DashboardFooter,
});
