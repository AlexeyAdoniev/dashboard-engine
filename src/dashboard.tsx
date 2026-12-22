import { AutomaticDashboard } from './dashboard/automatic';
import { DashboardRoot } from './dashboard/root';
import { DashboardToolbar } from './dashboard/toolbar';
import { DashboardRowActions } from './dashboard/row-actions';
import { DashboardActionBar } from './dashboard/action-bar';
import { DashboardFeatures } from './dashboard/features';
import { ComposableTable } from './dashboard/table';
import { DashboardFooter } from './dashboard/footer';

export { DashboardToolbar } from './dashboard/toolbar';
export { DashboardRowActions } from './dashboard/row-actions';
export { DashboardActionBar, type DashboardActionBarProps } from './dashboard/action-bar';
export { DashboardFeatures, type DashboardFeaturesProps } from './dashboard/features';
export { DashboardTable, type DashboardTableProps } from './dashboard/table';
export { DashboardFooter, type DashboardFooterProps } from './dashboard/footer';

export const Dashboard = Object.assign(AutomaticDashboard, {
  Root: DashboardRoot,
  Toolbar: DashboardToolbar,
  RowActions: DashboardRowActions,
  ActionBar: DashboardActionBar,
  Features: DashboardFeatures,
  Table: ComposableTable,
  Footer: DashboardFooter,
});
