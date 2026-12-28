import type { DashboardRequest, DashboardSnapshot } from './contracts';
import { validatePaginationResult } from './pagination/logic';
import { validateDashboardSchema } from './validate-dashboard-schema';

export function validateDashboardSnapshot(snapshot: DashboardSnapshot, request: DashboardRequest): DashboardSnapshot {
  validatePaginationResult(snapshot.pagination, request.pagination);
  const schema = validateDashboardSchema(snapshot.schema);
  return schema === snapshot.schema ? snapshot : { ...snapshot, schema };
}
