import { money } from '../../shared/money/index.js';

export function serializeEntry(entry) {
  return {
    id: String(entry._id),
    type: entry.type,
    seller: String(entry.seller),
    order: entry.order ? String(entry.order) : null,
    sellerOrder: entry.sellerOrder ? String(entry.sellerOrder) : null,
    amount: money(entry.amount),
    currency: entry.currency,
    lines: entry.lines.map((line) => ({
      account: line.account,
      debit: money(line.debit),
      credit: money(line.credit),
    })),
    memo: entry.memo ?? null,
    reversalOf: entry.reversalOf ? String(entry.reversalOf) : null,
    actorRole: entry.actorRole ?? null,
    occurredAt: entry.occurredAt,
    createdAt: entry.createdAt,
  };
}

export function serializeCommissionRate(rate) {
  return {
    id: String(rate._id),
    seller: String(rate.seller),
    rateBps: rate.rateBps,
    percent: rate.rateBps / 100,
    effectiveFrom: rate.effectiveFrom,
    note: rate.note ?? null,
    createdAt: rate.createdAt,
  };
}

export function serializeRemittance(remittance) {
  return {
    id: String(remittance._id),
    sellerOrder: String(remittance.sellerOrder),
    order: String(remittance.order),
    amount: money(remittance.amount),
    collectedAmount: money(remittance.collectedAmount),
    reference: remittance.reference,
    remittedAt: remittance.remittedAt,
    status: remittance.status,
    reviewedAt: remittance.reviewedAt ?? null,
    reviewNote: remittance.reviewNote ?? null,
    createdAt: remittance.createdAt,
  };
}

export function serializeCommissionPayment(payment) {
  return {
    id: String(payment._id),
    seller: String(payment.seller),
    amount: money(payment.amount),
    reference: payment.reference,
    paidAt: payment.paidAt,
    note: payment.note ?? null,
    createdAt: payment.createdAt,
  };
}
