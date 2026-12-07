import { Router } from 'express';

import { ROLES } from '../../shared/constants/index.js';
import { validate } from '../../shared/middleware/validate.js';
import { requireAuth, requireRole } from '../auth/auth.middleware.js';
import { requireStore } from '../seller/store.middleware.js';
import { createDashboardSellerController } from './dashboard.seller.controller.js';
import { dashboardQuerySchema } from './dashboard.validation.js';

/**
 * The seller's home. `requireStore` and not `requireActiveStore`: a shop that is
 * paused still has orders in flight and money with the courier, and the owner
 * needs to see them.
 */
export function createDashboardSellerRouter({ service }) {
  const router = Router();
  const controller = createDashboardSellerController(service);

  router.use(requireAuth, requireRole(ROLES.SELLER));

  router.get('/', requireStore(), validate(dashboardQuerySchema), controller.overview);

  return router;
}
