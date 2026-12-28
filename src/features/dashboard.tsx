import { DashboardPagination } from './pagination/pagination';
import { AutomaticDashboard } from './automatic';
import { DashboardRoot } from './root';
import { DashboardToolbar } from './tools/toolbar';
import { DashboardRowActions } from './actions/row-actions/row-actions';
import { DashboardActionBar } from './actions/action-bar';
import { DashboardFeatures } from './actions/features';
import { ComposableTable } from './table/table';
import { DashboardFooter } from './table/footer/footer';

export { DashboardPagination } from './pagination/pagination';
export { DashboardToolbar } from './tools/toolbar';
export { DashboardRowActions } from './actions/row-actions/row-actions';
export { DashboardActionBar, type DashboardActionBarProps } from './actions/action-bar';
export { DashboardFeatures, type DashboardFeaturesProps } from './actions/features';
export { DashboardTable, type DashboardTableProps } from './table/table';
export { DashboardFooter, type DashboardFooterProps } from './table/footer/footer';

export const Dashboard = Object.assign(AutomaticDashboard, {
  Root: DashboardRoot,
  Toolbar: DashboardToolbar,
  ActionBar: DashboardActionBar,
  RowActions: DashboardRowActions,
  Features: DashboardFeatures,
  Table: ComposableTable,
  Footer: DashboardFooter,
  Pagination: DashboardPagination,
});
