import { money } from '../../shared/money/index.js';

function storeRef(store) {
  if (!store) return null;

  if (typeof store === 'object' && store.name !== undefined) {
    return { id: String(store._id), name: store.name ?? null, slug: store.slug ?? null };
  }

  return { id: String(store) };
}

export function serializeReturn(request) {
  if (!request) return null;

  const sellerOrder =
    request.sellerOrder && request.sellerOrder.number
      ? {
          id: String(request.sellerOrder._id),
          number: request.sellerOrder.number,
          total: money(request.sellerOrder.total ?? 0),
          collectedAmount: money(request.sellerOrder.collectedAmount ?? 0),
        }
      : { id: request.sellerOrder ? String(request.sellerOrder) : null };

  return {
    id: String(request._id),
    status: request.status,
    reason: request.reason,
    reverseShippingPaidBy: request.reverseShippingPaidBy,
    note: request.note ?? null,
    requestedAt: request.requestedAt,
    order: request.order
      ? { id: String(request.order._id ?? request.order), number: request.order.number ?? null }
      : null,
    sellerOrder,
    store: storeRef(request.store),
    refund: request.refund
      ? {
          amount: money(request.refund.amount),
          method: request.refund.method,
          reference: request.refund.reference ?? null,
          proofNote: request.refund.proofNote ?? null,
          recordedAt: request.refund.recordedAt ?? null,
          verifiedAt: request.refund.verifiedAt ?? null,
          ledgerEntryId: request.refund.ledgerEntry ? String(request.refund.ledgerEntry) : null,
        }
      : null,
    history: (request.history ?? []).map((entry) => ({
      status: entry.status,
      role: entry.role ?? null,
      note: entry.note ?? null,
      at: entry.at,
    })),
    createdAt: request.createdAt,
    updatedAt: request.updatedAt,
  };
}
