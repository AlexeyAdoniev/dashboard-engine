import type { ComponentProps } from 'react';
import './action-bar.css';

export type DashboardActionBarProps = ComponentProps<'div'>;

export function DashboardActionBar({ className, ...props }: DashboardActionBarProps) {
  return <div {...props} data-slot="dashboard-action-bar"
    className={`dashboard-action-bar ${className ?? ''}`} />;
}
