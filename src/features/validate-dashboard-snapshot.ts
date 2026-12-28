import type { DashboardRequest, DashboardSnapshot } from './contracts';
import { validatePaginationResult } from './pagination/logic';

export function validateDashboardSnapshot(snapshot: DashboardSnapshot, request: DashboardRequest): DashboardSnapshot {
  validatePaginationResult(snapshot.pagination, request.pagination);
  return snapshot;
}
