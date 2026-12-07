import { Router } from 'express';

import { PERMISSIONS } from '../../shared/constants/index.js';
import { validate } from '../../shared/middleware/validate.js';
import { requireAuth, requirePermission } from '../auth/auth.middleware.js';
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

  router.use(requireAuth);

  router.get(
    '/',
    requirePermission(PERMISSIONS.COUPONS_READ),
    validate(listCouponsSchema),
    controller.list,
  );
  router.post(
    '/',
    requirePermission(PERMISSIONS.COUPONS_WRITE),
    validate(createCouponSchema),
    controller.create,
  );
  router.patch(
    '/:id',
    requirePermission(PERMISSIONS.COUPONS_WRITE),
    validate(updateCouponSchema),
    controller.update,
  );
  router.post(
    '/:id/active',
    requirePermission(PERMISSIONS.COUPONS_WRITE),
    validate(setActiveSchema),
    controller.setActive,
  );

  return router;
}
