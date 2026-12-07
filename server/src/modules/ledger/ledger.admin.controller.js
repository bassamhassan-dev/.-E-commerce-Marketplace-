import { asyncHandler } from '../../shared/utils/async-handler.js';
import { sendSuccess } from '../../shared/utils/response.js';
import { recordAuditEntry } from '../audit/audit-log.service.js';
import {
  serializeCommissionPayment,
  serializeCommissionRate,
  serializeDuesBySeller,
  serializeEntry,
  serializeReconciliation,
  serializeRemittance,
} from './ledger.serializer.js';

/** Every money decision the admin takes leaves an audit entry, like every other admin decision. */
function audit(req, { action, resourceType, resourceId, metadata }) {
  return recordAuditEntry({
    actor: req.user,
    action,
    resourceType,
    resourceId,
    method: req.method,
    path: req.originalUrl,
    requestId: req.id,
    ip: req.ip,
    metadata,
  });
}

export function createLedgerAdminController(service) {
  return {
    /** The period report: what the ledger did between two days, and what the orders did. */
    reconciliation: asyncHandler(async (req, res) => {
      const report = await service.reconciliation({
        from: req.query.from,
        to: req.query.to,
      });

      return sendSuccess(res, { reconciliation: serializeReconciliation(report) });
    }),

    setRate: asyncHandler(async (req, res) => {
      const rate = await service.setCommissionRate({
        sellerId: req.body.sellerId,
        rateBps: req.body.rateBps,
        effectiveFrom: req.body.effectiveFrom ?? new Date(),
        note: req.body.note,
        actor: req.user,
      });

      await audit(req, {
        action: 'commissionRate.create',
        resourceType: 'commissionRate',
        resourceId: rate._id,
        metadata: { rateBps: rate.rateBps, effectiveFrom: rate.effectiveFrom },
      });

      return sendSuccess(res, { rate: serializeCommissionRate(rate) }, { status: 201 });
    }),

    listRates: asyncHandler(async (req, res) => {
      const rates = await service.listCommissionRates({ sellerId: req.params.sellerId });

      return sendSuccess(res, { rates: rates.map(serializeCommissionRate) });
    }),

    recordCommissionPayment: asyncHandler(async (req, res) => {
      const payment = await service.recordCommissionPayment({
        sellerId: req.body.sellerId,
        amount: req.body.amount,
        reference: req.body.reference,
        paidAt: req.body.paidAt ?? new Date(),
        note: req.body.note,
        actor: req.user,
      });

      await audit(req, {
        action: 'commissionPayment.create',
        resourceType: 'commissionPayment',
        resourceId: payment._id,
        metadata: { amount: payment.amount, reference: payment.reference },
      });

      return sendSuccess(res, { payment: serializeCommissionPayment(payment) }, { status: 201 });
    }),

    list: asyncHandler(async (req, res) => {
      const { entries, meta } = await service.list({
        seller: req.query.sellerId,
        type: req.query.type,
        page: req.query.page,
        limit: req.query.limit,
      });

      return sendSuccess(res, { entries: entries.map(serializeEntry) }, { meta });
    }),

    /** Every seller's outstanding cash with the couriers, largest and oldest first. */
    dues: asyncHandler(async (req, res) => {
      const dues = await service.duesBySeller();

      return sendSuccess(res, { dues: serializeDuesBySeller(dues) });
    }),

    summary: asyncHandler(async (_req, res) => {
      return sendSuccess(res, { ledger: await service.summary() });
    }),

    reverse: asyncHandler(async (req, res) => {
      const entry = await service.reverse({
        entryId: req.params.id,
        reason: req.body.reason,
        actor: req.user,
      });

      await audit(req, {
        action: 'ledgerEntry.reverse',
        resourceType: 'ledgerEntry',
        resourceId: entry._id,
        metadata: { reversalOf: String(entry.reversalOf), reason: req.body.reason },
      });

      return sendSuccess(res, { entry: serializeEntry(entry) }, { status: 201 });
    }),

    reconcile: asyncHandler(async (req, res) => {
      const remittance = await service.reviewRemittance({
        remittanceId: req.params.id,
        decision: 'reconcile',
        note: req.body?.note,
        actor: req.user,
      });

      await audit(req, {
        action: 'remittance.reconcile',
        resourceType: 'codRemittance',
        resourceId: remittance._id,
      });

      return sendSuccess(res, { remittance: serializeRemittance(remittance) });
    }),

    dispute: asyncHandler(async (req, res) => {
      const remittance = await service.reviewRemittance({
        remittanceId: req.params.id,
        decision: 'dispute',
        note: req.body?.note,
        actor: req.user,
      });

      await audit(req, {
        action: 'remittance.dispute',
        resourceType: 'codRemittance',
        resourceId: remittance._id,
        metadata: { note: req.body?.note },
      });

      return sendSuccess(res, { remittance: serializeRemittance(remittance) });
    }),
  };
}
