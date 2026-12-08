import { Router } from 'express';

import { PERMISSIONS } from '../../shared/constants/index.js';
import { validate } from '../../shared/middleware/validate.js';
import { requireAuth, requirePermission } from '../auth/auth.middleware.js';
import { createAdminReturnController } from './return.controller.js';
import {
  decideReturnSchema,
  listReturnsSchema,
  returnIdSchema,
  verifyRefundSchema,
} from './return.validation.js';

/**
 * The escalation desk. Reading and deciding are one permission; proving the
 * money actually went back is a second one, because that is a ledger act.
 */
export function createAdminReturnRouter({ service }) {
  const router = Router();
  const controller = createAdminReturnController(service);

  router.use(requireAuth);

  router.get(
    '/',
    requirePermission(PERMISSIONS.RETURNS_READ),
    validate(listReturnsSchema),
    controller.list,
  );
  router.get(
    '/:id',
    requirePermission(PERMISSIONS.RETURNS_READ),
    validate(returnIdSchema),
    controller.get,
  );
  router.post(
    '/:id/decision',
    requirePermission(PERMISSIONS.RETURNS_DECIDE),
    validate(decideReturnSchema),
    controller.decide,
  );
  router.post(
    '/:id/refund/verify',
    requirePermission(PERMISSIONS.RETURNS_REFUND),
    validate(verifyRefundSchema),
    controller.verifyRefund,
  );

  return router;
}
