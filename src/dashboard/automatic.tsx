import { DashboardRoot, type DashboardRootProps } from './root';
import { DashboardToolbar } from './toolbar';
import { DashboardActions } from './actions';
import { DashboardActionBar } from './action-bar';
import { DashboardControl } from './control';
import { DashboardTable } from './table';

export function AutomaticDashboard(props: DashboardRootProps) {
  return <DashboardRoot {...props}>{props.children ?? <section className="rounded-lg border bg-white text-slate-950">
    <DashboardToolbar />
    {props.isRowActionsEnabled ? <DashboardActionBar>
      <DashboardActions />
      <DashboardControl />
    </DashboardActionBar> : null}
    <DashboardTable />
  </section>}</DashboardRoot>;
}
