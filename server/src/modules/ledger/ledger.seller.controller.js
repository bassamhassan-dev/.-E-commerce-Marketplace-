import { money } from '../../shared/money/index.js';
import { asyncHandler } from '../../shared/utils/async-handler.js';
import { sendSuccess } from '../../shared/utils/response.js';
import { serializeDues, serializeEntry, serializeRemittance } from './ledger.serializer.js';

export function createLedgerSellerController(service) {
  return {
    /** The seller's own statement: their entries, their rate, and what they owe. */
    statement: asyncHandler(async (req, res) => {
      const { entries, rate, receivable } = await service.sellerStatement({
        seller: req.user.id ?? req.user._id,
      });

      return sendSuccess(res, {
        rate: { rateBps: rate.rateBps, percent: rate.rateBps / 100, source: rate.source },
        receivable: money(receivable),
        entries: entries.map(serializeEntry),
      });
    }),

    /** What the couriers still owe this seller, order by order, with how old it is. */
    dues: asyncHandler(async (req, res) => {
      const dues = await service.duesFor({ seller: req.user.id ?? req.user._id });

      return sendSuccess(res, { dues: serializeDues(dues) });
    }),

    /** The courier transferred the cash: the seller records it, the admin matches it. */
    recordRemittance: asyncHandler(async (req, res) => {
      const remittance = await service.recordRemittance({
        user: req.user,
        sellerOrderId: req.params.id,
        data: req.body,
      });

      return sendSuccess(res, { remittance: serializeRemittance(remittance) }, { status: 201 });
    }),
  };
}
