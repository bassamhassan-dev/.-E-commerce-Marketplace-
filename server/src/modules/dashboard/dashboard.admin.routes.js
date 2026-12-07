import { Router } from 'express';

import { PERMISSIONS } from '../../shared/constants/index.js';
import { validate } from '../../shared/middleware/validate.js';
import { requireAuth, requirePermission } from '../auth/auth.middleware.js';
import { createDashboardAdminController } from './dashboard.admin.controller.js';
import { dashboardQuerySchema } from './dashboard.validation.js';

/** The admin's home: one screen, one request, every number on it from the same moment. */
export function createDashboardAdminRouter({ service }) {
  const router = Router();
  const controller = createDashboardAdminController(service);

  router.use(requireAuth);

  router.get(
    '/',
    requirePermission(PERMISSIONS.DASHBOARD_READ),
    validate(dashboardQuerySchema),
    controller.overview,
  );

  return router;
}
