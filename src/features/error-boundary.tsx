import { Component, type ErrorInfo, type ReactNode } from 'react';

export class DashboardErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean }> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Dashboard rendering failed.', error, info);
  }

  render() {
    if (this.state.hasError) {
      return <div role="alert" className="rounded-md border p-4 text-sm">
        This dashboard could not be displayed. Please reload the page or contact support.
      </div>;
    }
    return this.props.children;
  }
}
