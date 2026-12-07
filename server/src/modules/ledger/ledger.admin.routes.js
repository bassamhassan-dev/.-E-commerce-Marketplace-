import { Router } from 'express';

import { ROLES } from '../../shared/constants/index.js';
import { validate } from '../../shared/middleware/validate.js';
import { requireAuth, requireRole } from '../auth/auth.middleware.js';
import { createLedgerAdminController } from './ledger.admin.controller.js';
import {
  commissionRateParamsSchema,
  listLedgerSchema,
  reconciliationSchema,
  recordCommissionPaymentSchema,
  reverseEntrySchema,
  reviewRemittanceSchema,
  setCommissionRateSchema,
} from './ledger.validation.js';

/** The money desk: rates, the ledger itself, remittance review and commission payments. */
export function createLedgerAdminRouter({ service }) {
  const router = Router();
  const controller = createLedgerAdminController(service);

  router.use(requireAuth, requireRole(ROLES.ADMIN));

  router.post('/commission-rates', validate(setCommissionRateSchema), controller.setRate);
  router.get(
    '/commission-rates/:sellerId',
    validate(commissionRateParamsSchema),
    controller.listRates,
  );
  router.post(
    '/commission-payments',
    validate(recordCommissionPaymentSchema),
    controller.recordCommissionPayment,
  );

  router.get('/dues', controller.dues);
  router.get('/ledger/summary', controller.summary);
  router.get('/ledger/reconciliation', validate(reconciliationSchema), controller.reconciliation);
  router.get('/ledger', validate(listLedgerSchema), controller.list);
  router.post('/ledger/:id/reverse', validate(reverseEntrySchema), controller.reverse);

  router.post('/remittances/:id/reconcile', validate(reviewRemittanceSchema), controller.reconcile);
  router.post('/remittances/:id/dispute', validate(reviewRemittanceSchema), controller.dispute);

  return router;
}
