import { Router } from 'express';

import { ROLES } from '../../shared/constants/index.js';
import { validate } from '../../shared/middleware/validate.js';
import { requireAuth, requireRole } from '../auth/auth.middleware.js';
import { createCouponController } from './coupon.controller.js';
import {
  createCouponSchema,
  listCouponsSchema,
  setActiveSchema,
  updateCouponSchema,
} from './coupon.validation.js';

/** Coupons belong to the shop, so they are the admin's to write. */
export function createCouponAdminRouter({ service }) {
  const router = Router();
  const controller = createCouponController({ service });

  router.use(requireAuth, requireRole(ROLES.ADMIN));

  router.get('/', validate(listCouponsSchema), controller.list);
  router.post('/', validate(createCouponSchema), controller.create);
  router.patch('/:id', validate(updateCouponSchema), controller.update);
  router.post('/:id/active', validate(setActiveSchema), controller.setActive);

  return router;
}
