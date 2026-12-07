import { request } from '../lib/api';

/**
 * The two dashboards, one function each.
 *
 * A dashboard is a single request on purpose: six boxes landing at six
 * different moments make the screen disagree with itself, and a person reading
 * a total does not want to wonder whether the number beside it is older.
 */
export const loadAdminDashboard = (days = 14) =>
  request(`/api/v1/admin/dashboard?days=${days}`).then((data) => data.dashboard);

export const loadSellerDashboard = (days = 14) =>
  request(`/api/v1/seller/dashboard?days=${days}`).then((data) => data.dashboard);
