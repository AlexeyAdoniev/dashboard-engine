import { DashboardRoot, type DashboardRootProps } from './root';
import { DashboardToolbar } from './toolbar';
import { DashboardRowActions } from './row-actions';
import { DashboardActionBar } from './action-bar';
import { DashboardFeatures } from './features';
import { DashboardTable } from './table';

export function AutomaticDashboard(props: DashboardRootProps) {
  return <DashboardRoot {...props}>{props.children ?? <section className="rounded-lg border bg-white text-slate-950">
    <DashboardToolbar />
    <DashboardActionBar>
      {props.isRowActionsEnabled ? <DashboardRowActions /> : null}
      <DashboardFeatures />
    </DashboardActionBar>
    <DashboardTable />
  </section>}</DashboardRoot>;
}
