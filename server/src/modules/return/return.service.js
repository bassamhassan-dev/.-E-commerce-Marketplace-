import mongoose from 'mongoose';

import { AppError } from '../../shared/errors/app-error.js';
import { LEDGER_ENTRY_TYPE } from '../ledger/ledger.accounts.js';
import { LedgerEntry } from '../ledger/ledger-entry.model.js';
import { Order } from '../order/order.model.js';
import { SELLER_ORDER_STATUS } from '../order/order.states.js';
import { SellerOrder } from '../order/seller-order.model.js';
import { ReturnRequest } from './return.model.js';
import { RETURN_STATUS, RETURN_WINDOW_DAYS, reverseShippingPaidBy } from './return.states.js';

const DAY_MS = 24 * 60 * 60 * 1000;

function idOf(value) {
  if (!value) return null;

  return value._id ?? value;
}

const POPULATE = [
  { path: 'order', select: 'number' },
  { path: 'sellerOrder', select: 'number total collectedAmount' },
  { path: 'store', select: 'name slug' },
];

function withRefs(query) {
  for (const populate of POPULATE) query.populate(populate);

  return query;
}

export function createReturnService({ ledger, notifier = null }) {
  /** How much of this order's collected cash has already been given back. */
  async function refundedOn(sellerOrderId, session = null) {
    const rows = await LedgerEntry.aggregate([
      {
        $match: {
          sellerOrder: new mongoose.Types.ObjectId(String(sellerOrderId)),
          type: LEDGER_ENTRY_TYPE.REVERSAL,
        },
      },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]).session(session);

    return rows[0]?.total ?? 0;
  }

  /** The buyer opens a return on a parcel that was actually delivered to them. */
  async function open({ user, sellerOrderId, reason, note }) {
    const customer = idOf(user);

    const sellerOrder = await SellerOrder.findById(sellerOrderId);
    if (!sellerOrder) throw new AppError('NOT_FOUND', 'Order not found');

    // The seller order does not carry the buyer, so the parent order answers
    // whether this is really their order. A stranger gets the same 404.
    const order = await Order.findById(sellerOrder.order).select('customer');
    if (!order || String(order.customer) !== String(customer)) {
      throw new AppError('NOT_FOUND', 'Order not found');
    }

    if (sellerOrder.status !== SELLER_ORDER_STATUS.DELIVERED) {
      throw new AppError(
        'INVALID_STATE_TRANSITION',
        'A return can be opened only after the parcel was delivered',
      );
    }

    const deliveredAt = sellerOrder.deliveredAt ?? sellerOrder.collectedAt;
    if (!deliveredAt)
      throw new AppError('INVALID_STATE_TRANSITION', 'This order has no delivery date');

    const closesAt = new Date(deliveredAt.getTime() + RETURN_WINDOW_DAYS * DAY_MS);

    if (Date.now() > closesAt.getTime()) {
      throw new AppError(
        'RETURN_WINDOW_CLOSED',
        `The ${RETURN_WINDOW_DAYS}-day return window closed on ${closesAt.toISOString()}`,
      );
    }

    const existing = await ReturnRequest.findOne({ sellerOrder: sellerOrder._id });
    if (existing) {
      throw new AppError('RETURN_ALREADY_EXISTS', 'This order already has a return request');
    }

    const now = new Date();

    const created = await ReturnRequest.create({
      order: sellerOrder.order,
      sellerOrder: sellerOrder._id,
      store: sellerOrder.store,
      seller: sellerOrder.seller,
      customer,
      reason,
      reverseShippingPaidBy: reverseShippingPaidBy(reason),
      note,
      status: RETURN_STATUS.REQUESTED,
      requestedAt: now,
      history: [{ status: RETURN_STATUS.REQUESTED, by: customer, role: 'customer', note, at: now }],
    });

    const request = await withRefs(ReturnRequest.findById(created._id));

    // The shop decides this one, so the shop is told the moment it exists.
    if (notifier) {
      const rows = await notifier.returnRequested({ returnRequest: request });
      notifier.dispatchAfterCommit(rows);
    }

    return request;
  }

  async function listMine({ user, status, page, limit }) {
    const query = { customer: idOf(user) };
    if (status) query.status = status;

    const [items, total] = await Promise.all([
      withRefs(
        ReturnRequest.find(query)
          .sort({ createdAt: -1 })
          .skip((page - 1) * limit)
          .limit(limit),
      ),
      ReturnRequest.countDocuments(query),
    ]);

    return { items, total };
  }

  async function getMine({ user, returnId }) {
    const request = await withRefs(ReturnRequest.findOne({ _id: returnId, customer: idOf(user) }));

    if (!request) throw new AppError('NOT_FOUND', 'Return request not found');

    return request;
  }

  async function listForStore({ store, status, page, limit }) {
    const query = { store: idOf(store) };
    if (status) query.status = status;

    const [items, total] = await Promise.all([
      withRefs(
        ReturnRequest.find(query)
          .sort({ createdAt: -1 })
          .skip((page - 1) * limit)
          .limit(limit),
      ),
      ReturnRequest.countDocuments(query),
    ]);

    return { items, total };
  }

  async function getForStore({ store, returnId }) {
    const request = await withRefs(ReturnRequest.findOne({ _id: returnId, store: idOf(store) }));

    if (!request) throw new AppError('NOT_FOUND', 'Return request not found');

    return request;
  }

  async function listForAdmin({ status, page, limit }) {
    const query = {};
    if (status) query.status = status;

    const [items, total] = await Promise.all([
      withRefs(
        ReturnRequest.find(query)
          .sort({ createdAt: -1 })
          .skip((page - 1) * limit)
          .limit(limit),
      ),
      ReturnRequest.countDocuments(query),
    ]);

    return { items, total };
  }

  async function getForAdmin({ returnId }) {
    const request = await withRefs(ReturnRequest.findById(returnId));
    if (!request) throw new AppError('NOT_FOUND', 'Return request not found');

    return request;
  }

  /**
   * The seller decides first (OPEN-05). An admin only steps in on an escalation,
   * and their decision is final.
   */
  async function decide({ returnId, store, actor, role, decision, note }) {
    const query = { _id: returnId };
    if (store) query.store = idOf(store);

    const request = await ReturnRequest.findOne(query);
    if (!request) throw new AppError('NOT_FOUND', 'Return request not found');

    const expected = role === 'admin' ? RETURN_STATUS.ESCALATED : RETURN_STATUS.REQUESTED;

    if (request.status !== expected) {
      throw new AppError(
        'INVALID_STATE_TRANSITION',
        role === 'admin'
          ? 'An admin decides only a return the buyer escalated'
          : 'This return was already decided',
      );
    }

    request.status = decision === 'approve' ? RETURN_STATUS.APPROVED : RETURN_STATUS.REJECTED;
    request.history.push({
      status: request.status,
      by: idOf(actor),
      role,
      note,
      at: new Date(),
    });

    await request.save();

    const decided = await withRefs(ReturnRequest.findById(request._id));

    // The buyer is the one waiting for this answer, whichever side gave it.
    if (notifier) {
      const rows = await notifier.returnDecided({ returnRequest: decided, decision, note });
      notifier.dispatchAfterCommit(rows);
    }

    return decided;
  }

  /** The buyer does not accept the seller's refusal: it goes to the platform. */
  async function escalate({ user, returnId, note }) {
    const request = await ReturnRequest.findOne({ _id: returnId, customer: idOf(user) });
    if (!request) throw new AppError('NOT_FOUND', 'Return request not found');

    if (request.status !== RETURN_STATUS.REJECTED) {
      throw new AppError('INVALID_STATE_TRANSITION', 'Only a rejected return can be escalated');
    }

    request.status = RETURN_STATUS.ESCALATED;
    request.history.push({
      status: RETURN_STATUS.ESCALATED,
      by: idOf(user),
      role: 'customer',
      note,
      at: new Date(),
    });

    await request.save();

    const escalated = await withRefs(ReturnRequest.findById(request._id));

    // A refused buyer has appealed to the platform, so the desk is told.
    if (notifier) {
      const rows = await notifier.returnEscalated({ returnRequest: escalated });
      notifier.dispatchAfterCommit(rows);
    }

    return escalated;
  }

  /**
   * The seller says they gave the money back. This writes no ledger entry: the
   * platform only records a refund it has seen proof of (OPEN-04).
   */
  async function recordRefund({ returnId, store, actor, amount, method, reference, proofNote }) {
    const request = await ReturnRequest.findOne({ _id: returnId, store: idOf(store) });
    if (!request) throw new AppError('NOT_FOUND', 'Return request not found');

    if (request.status !== RETURN_STATUS.APPROVED) {
      throw new AppError(
        'INVALID_STATE_TRANSITION',
        'Approve the return before recording a refund',
      );
    }

    const sellerOrder = await SellerOrder.findById(request.sellerOrder);
    if (!sellerOrder) throw new AppError('NOT_FOUND', 'Order not found');

    if (!sellerOrder.collectedAmount || !sellerOrder.collectedAt) {
      throw new AppError(
        'INVALID_STATE_TRANSITION',
        'Nothing was collected on this order, so there is nothing to refund',
      );
    }

    const refunded = await refundedOn(sellerOrder._id);
    const available = sellerOrder.collectedAmount - refunded;

    if (amount > available) {
      throw new AppError(
        'REFUND_EXCEEDS_COLLECTED',
        'The refund is more than the money actually collected on this order',
        {
          details: [
            { field: 'amount', message: `At most ${available} piasters can still be refunded` },
          ],
        },
      );
    }

    const now = new Date();

    request.status = RETURN_STATUS.REFUND_RECORDED;
    request.refund = {
      amount,
      method,
      reference,
      proofNote,
      recordedBy: idOf(actor),
      recordedAt: now,
    };
    request.history.push({
      status: RETURN_STATUS.REFUND_RECORDED,
      by: idOf(actor),
      role: 'seller',
      note: proofNote,
      at: now,
    });

    await request.save();

    const recorded = await withRefs(ReturnRequest.findById(request._id));

    // Nothing is posted to the books until an admin sees the proof, so the
    // admin is the one told.
    if (notifier) {
      const rows = await notifier.returnRefundRecorded({ returnRequest: recorded, amount });
      notifier.dispatchAfterCommit(rows);
    }

    return recorded;
  }

  /**
   * The admin looks at the proof. Approving posts the mirror entry against the
   * collection, in the same transaction that closes the return; rejecting sends
   * it back to the seller, who can record it again properly.
   */
  async function verifyRefund({ returnId, actor, approved, note }) {
    const session = await mongoose.startSession();
    let refundedId;

    try {
      await session.withTransaction(async () => {
        const request = await ReturnRequest.findById(returnId).session(session);
        if (!request) throw new AppError('NOT_FOUND', 'Return request not found');

        if (request.status !== RETURN_STATUS.REFUND_RECORDED) {
          throw new AppError(
            'INVALID_STATE_TRANSITION',
            'This return has no refund waiting for verification',
          );
        }

        const now = new Date();

        if (!approved) {
          request.status = RETURN_STATUS.APPROVED;
          request.refund.verifiedBy = idOf(actor);
          request.refund.verifiedAt = now;
          request.refund.rejectedNote = note;
          request.history.push({
            status: RETURN_STATUS.APPROVED,
            by: idOf(actor),
            role: 'admin',
            note,
            at: now,
          });

          await request.save({ session });
          refundedId = request._id;

          return;
        }

        const sellerOrder = await SellerOrder.findById(request.sellerOrder).session(session);
        if (!sellerOrder) throw new AppError('NOT_FOUND', 'Order not found');

        const entry = await ledger.postRefundReversal({
          sellerOrder,
          returnRequest: request,
          amount: request.refund.amount,
          actor,
          session,
        });

        request.status = RETURN_STATUS.REFUNDED;
        request.refund.verifiedBy = idOf(actor);
        request.refund.verifiedAt = now;
        request.refund.ledgerEntry = entry._id;
        request.history.push({
          status: RETURN_STATUS.REFUNDED,
          by: idOf(actor),
          role: 'admin',
          note,
          at: now,
        });

        await request.save({ session });
        refundedId = request._id;
      });
    } finally {
      await session.endSession();
    }

    const verified = await withRefs(ReturnRequest.findById(refundedId));

    if (notifier) {
      const rows = approved
        ? await notifier.returnRefunded({ returnRequest: verified, amount: verified.refund?.amount })
        : await notifier.returnDecided({
            returnRequest: verified,
            decision: 'refund_rejected',
            note,
            recipientRole: 'seller',
          });
      notifier.dispatchAfterCommit(rows);
    }

    return verified;
  }

  return {
    open,
    listMine,
    getMine,
    listForStore,
    getForStore,
    listForAdmin,
    getForAdmin,
    decide,
    escalate,
    recordRefund,
    verifyRefund,
    refundedOn,
  };
}
