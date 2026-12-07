import { Router } from 'express';

import { ROLES } from '../../shared/constants/index.js';
import { validate } from '../../shared/middleware/validate.js';
import { requireAuth, requireRole } from '../auth/auth.middleware.js';
import { createAdminReturnController } from './return.controller.js';
import {
  decideReturnSchema,
  listReturnsSchema,
  returnIdSchema,
  verifyRefundSchema,
} from './return.validation.js';

export function createAdminReturnRouter({ service }) {
  const router = Router();
  const controller = createAdminReturnController(service);

  router.use(requireAuth, requireRole(ROLES.ADMIN));

  router.get('/', validate(listReturnsSchema), controller.list);
  router.get('/:id', validate(returnIdSchema), controller.get);
  router.post('/:id/decision', validate(decideReturnSchema), controller.decide);
  router.post('/:id/refund/verify', validate(verifyRefundSchema), controller.verifyRefund);

  return router;
}
