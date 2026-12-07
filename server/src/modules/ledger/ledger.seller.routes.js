import { Router } from 'express';

import { ROLES } from '../../shared/constants/index.js';
import { validate } from '../../shared/middleware/validate.js';
import { requireAuth, requireRole } from '../auth/auth.middleware.js';
import { createLedgerSellerController } from './ledger.seller.controller.js';
import { recordRemittanceSchema } from './ledger.validation.js';

export function createLedgerSellerRouter({ service }) {
  const router = Router();
  const controller = createLedgerSellerController(service);

  router.use(requireAuth, requireRole(ROLES.SELLER));

  router.get('/ledger', controller.statement);
  router.get('/dues', controller.dues);
  router.post(
    '/orders/:id/remittance',
    validate(recordRemittanceSchema),
    controller.recordRemittance,
  );

  return router;
}
