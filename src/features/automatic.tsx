import { DashboardRoot, type DashboardRootProps } from './root';
import { DashboardToolbar } from './tools/toolbar';
import { DashboardRowActions } from './actions/row-actions/row-actions';
import { DashboardActionBar } from './actions/action-bar';
import { DashboardFeatures } from './actions/features';
import { DashboardPagination } from './pagination/pagination';
import { DashboardTable } from './table/table';

export function AutomaticDashboard(props: DashboardRootProps) {
  return <DashboardRoot {...props}>{props.children ?? <section className="rounded-lg border bg-white text-slate-950">
    <DashboardToolbar />
    <DashboardActionBar>
      {props.isRowActionsEnabled ? <DashboardRowActions /> : null}
      <DashboardFeatures />
    </DashboardActionBar>
    <DashboardTable />
    <DashboardPagination />
  </section>}</DashboardRoot>;
}
