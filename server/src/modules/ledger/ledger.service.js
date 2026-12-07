import mongoose from 'mongoose';

import { AppError } from '../../shared/errors/app-error.js';
import { PAYMENT_STATUS, assertPaymentMove } from '../order/order.states.js';
import { SellerOrder } from '../order/seller-order.model.js';
import { CodRemittance, REMITTANCE_STATUS } from './cod-remittance.model.js';
import { CommissionPayment } from './commission-payment.model.js';
import { CommissionRate } from './commission-rate.model.js';
import { LEDGER_ACCOUNT, LEDGER_ACCOUNTS, LEDGER_ENTRY_TYPE } from './ledger.accounts.js';
import { buildDues } from './ledger.dues.js';
import { LedgerEntry } from './ledger-entry.model.js';
import { assertBalanced, balanceOf, commissionFor } from './ledger.rules.js';

function idOf(value) {
  return value?.id ?? value?._id;
}

export function createLedgerService({ defaultRateBps }) {
  /**
   * The rate in force for a seller at a moment: the newest rate that has
   * started, or the platform default for a seller who has none yet.
   */
  async function resolveRate({ seller, at = new Date(), session }) {
    const query = CommissionRate.findOne({ seller, effectiveFrom: { $lte: at } }).sort({
      effectiveFrom: -1,
    });
    if (session) query.session(session);

    const rate = await query;

    return rate
      ? { rateBps: rate.rateBps, source: 'seller', rateId: rate._id }
      : { rateBps: defaultRateBps, source: 'default', rateId: null };
  }

  async function setCommissionRate({ sellerId, rateBps, effectiveFrom, note, actor }) {
    try {
      return await CommissionRate.create({
        seller: sellerId,
        rateBps,
        effectiveFrom,
        note,
        createdBy: idOf(actor),
      });
    } catch (error) {
      if (error?.code === 11000) throw new AppError('COMMISSION_RATE_TAKEN');

      throw error;
    }
  }

  function listCommissionRates({ sellerId }) {
    return CommissionRate.find({ seller: sellerId }).sort({ effectiveFrom: -1 });
  }

  /** The only writer of ledger entries. The balance rule is checked before the write. */
  async function post({
    type,
    seller,
    store,
    order,
    sellerOrder,
    lines,
    memo,
    source,
    reversalOf,
    actor,
    actorRole,
    occurredAt,
    session,
  }) {
    const amount = assertBalanced(lines);

    const [entry] = await LedgerEntry.create(
      [
        {
          type,
          seller,
          store,
          order,
          sellerOrder,
          lines,
          amount,
          memo,
          source,
          reversalOf,
          actor: idOf(actor),
          actorRole,
          occurredAt: occurredAt ?? new Date(),
        },
      ],
      { session },
    );

    return entry;
  }

  /**
   * Delivery collected the cash. Two entries, both posted in the caller's
   * transaction: the collection itself (the courier now holds money that
   * belongs to the seller) and the commission, which becomes a receivable on
   * the seller at this exact moment (codFlow in the brief).
   */
  async function postCollection({ sellerOrder, actor, session, occurredAt }) {
    const total = sellerOrder.total;

    const collection = await post({
      type: LEDGER_ENTRY_TYPE.COD_COLLECTION,
      seller: sellerOrder.seller,
      store: sellerOrder.store,
      order: sellerOrder.order,
      sellerOrder: sellerOrder._id,
      source: sellerOrder._id,
      memo: `COD collected for ${sellerOrder.number}`,
      lines: [
        { account: LEDGER_ACCOUNT.COD_IN_TRANSIT, debit: total },
        { account: LEDGER_ACCOUNT.SELLER_PAYABLE, credit: total },
      ],
      actor,
      actorRole: 'seller',
      occurredAt,
      session,
    });

    let commission = null;

    if (sellerOrder.commissionAmount > 0) {
      commission = await post({
        type: LEDGER_ENTRY_TYPE.COMMISSION,
        seller: sellerOrder.seller,
        store: sellerOrder.store,
        order: sellerOrder.order,
        sellerOrder: sellerOrder._id,
        source: sellerOrder._id,
        memo: `Commission ${sellerOrder.commissionRateBps / 100}% on ${sellerOrder.number}`,
        lines: [
          { account: LEDGER_ACCOUNT.COMMISSION_RECEIVABLE, debit: sellerOrder.commissionAmount },
          { account: LEDGER_ACCOUNT.COMMISSION_REVENUE, credit: sellerOrder.commissionAmount },
        ],
        actor,
        actorRole: 'system',
        occurredAt,
        session,
      });
    }

    return { collection, commission };
  }

  /** The seller records that the courier transferred the cash to them. */
  async function recordRemittance({ user, sellerOrderId, data }) {
    const session = await mongoose.startSession();
    let remittanceId;

    try {
      await session.withTransaction(async () => {
        const sellerOrder = await SellerOrder.findOne({
          _id: sellerOrderId,
          seller: idOf(user),
        }).session(session);

        if (!sellerOrder) throw new AppError('NOT_FOUND', 'Order not found');

        if (sellerOrder.paymentStatus !== PAYMENT_STATUS.COLLECTED) {
          throw new AppError(
            'PAYMENT_NOT_COLLECTED',
            'The courier has not collected anything on this order yet',
          );
        }

        // What the courier still holds is what was collected minus what has
        // already been recorded as arrived. A short transfer leaves the rest
        // outstanding on the order instead of being refused or hidden.
        const [remitted] = await LedgerEntry.aggregate([
          {
            $match: {
              sellerOrder: sellerOrder._id,
              type: LEDGER_ENTRY_TYPE.COD_REMITTANCE,
            },
          },
          { $group: { _id: null, total: { $sum: '$amount' } } },
        ]).session(session);

        const outstanding = sellerOrder.collectedAmount - (remitted?.total ?? 0);

        if (outstanding <= 0) {
          throw new AppError(
            'REMITTANCE_ALREADY_RECORDED',
            'Everything collected on this order is already recorded as remitted',
          );
        }

        const amount = data.amount ?? outstanding;

        if (amount > outstanding) {
          throw new AppError(
            'REMITTANCE_AMOUNT_INVALID',
            'The remitted amount is more than the courier still holds on this order',
            {
              details: [
                {
                  field: 'amount',
                  message: `The courier still holds ${outstanding} piasters on this order`,
                },
              ],
            },
          );
        }

        const shortfall = outstanding - amount;

        const [remittance] = await CodRemittance.create(
          [
            {
              sellerOrder: sellerOrder._id,
              order: sellerOrder.order,
              seller: sellerOrder.seller,
              store: sellerOrder.store,
              amount,
              collectedAmount: sellerOrder.collectedAmount,
              shortfall,
              reference: data.reference,
              remittedAt: data.remittedAt ?? new Date(),
              recordedBy: idOf(user),
            },
          ],
          { session },
        );

        // Only a transfer that clears the order moves the payment status. A
        // short one leaves the order collected, so the remainder keeps showing as
        // money the courier still holds.
        if (shortfall === 0) {
          assertPaymentMove(sellerOrder.paymentStatus, PAYMENT_STATUS.REMITTED, 'seller');

          await SellerOrder.updateOne(
            { _id: sellerOrder._id, paymentStatus: sellerOrder.paymentStatus },
            { $set: { paymentStatus: PAYMENT_STATUS.REMITTED } },
            { session },
          );
        }

        await post({
          type: LEDGER_ENTRY_TYPE.COD_REMITTANCE,
          seller: sellerOrder.seller,
          store: sellerOrder.store,
          order: sellerOrder.order,
          sellerOrder: sellerOrder._id,
          source: remittance._id,
          memo: `Courier remitted ${sellerOrder.number} (${data.reference})`,
          lines: [
            { account: LEDGER_ACCOUNT.SELLER_PAYABLE, debit: amount },
            { account: LEDGER_ACCOUNT.COD_IN_TRANSIT, credit: amount },
          ],
          actor: user,
          actorRole: 'seller',
          occurredAt: remittance.remittedAt,
          session,
        });

        remittanceId = remittance._id;
      });
    } finally {
      await session.endSession();
    }

    return CodRemittance.findById(remittanceId);
  }

  /** The admin matches the remittance, or opens a dispute instead. */
  async function reviewRemittance({ remittanceId, decision, note, actor }) {
    const session = await mongoose.startSession();
    let updatedId;

    try {
      await session.withTransaction(async () => {
        const remittance = await CodRemittance.findById(remittanceId).session(session);
        if (!remittance) throw new AppError('NOT_FOUND', 'Remittance not found');

        if (remittance.status !== REMITTANCE_STATUS.RECORDED) {
          throw new AppError('REMITTANCE_ALREADY_REVIEWED');
        }

        const to = decision === 'reconcile' ? PAYMENT_STATUS.RECONCILED : PAYMENT_STATUS.DISPUTED;

        const sellerOrder = await SellerOrder.findById(remittance.sellerOrder).session(session);
        if (!sellerOrder) throw new AppError('NOT_FOUND', 'Order not found');

        assertPaymentMove(sellerOrder.paymentStatus, to, 'admin');

        await SellerOrder.updateOne(
          { _id: sellerOrder._id },
          { $set: { paymentStatus: to } },
          { session },
        );

        const status =
          decision === 'reconcile' ? REMITTANCE_STATUS.RECONCILED : REMITTANCE_STATUS.DISPUTED;

        await CodRemittance.updateOne(
          { _id: remittance._id, status: REMITTANCE_STATUS.RECORDED },
          {
            $set: {
              status,
              reviewedBy: idOf(actor),
              reviewedAt: new Date(),
              reviewNote: note,
            },
          },
          { session },
        );

        updatedId = remittance._id;
      });
    } finally {
      await session.endSession();
    }

    return CodRemittance.findById(updatedId);
  }

  /** What the seller still owes the platform, from the entries themselves. */
  async function receivableFor({ seller, session }) {
    const query = LedgerEntry.find({
      seller,
      'lines.account': LEDGER_ACCOUNT.COMMISSION_RECEIVABLE,
    });
    if (session) query.session(session);

    const entries = await query;

    return entries.reduce(
      (total, entry) => total + balanceOf(entry.lines, LEDGER_ACCOUNT.COMMISSION_RECEIVABLE),
      0,
    );
  }

  async function recordCommissionPayment({ sellerId, amount, reference, paidAt, note, actor }) {
    const session = await mongoose.startSession();
    let paymentId;

    try {
      await session.withTransaction(async () => {
        const outstanding = await receivableFor({ seller: sellerId, session });

        if (amount > outstanding) {
          throw new AppError(
            'COMMISSION_ALREADY_PAID',
            'This seller does not owe that much commission',
            {
              details: [
                {
                  field: 'amount',
                  message: `The outstanding commission is ${outstanding} piasters`,
                },
              ],
            },
          );
        }

        const [payment] = await CommissionPayment.create(
          [
            {
              seller: sellerId,
              amount,
              reference,
              paidAt,
              note,
              recordedBy: idOf(actor),
            },
          ],
          { session },
        );

        await post({
          type: LEDGER_ENTRY_TYPE.COMMISSION_PAYMENT,
          seller: sellerId,
          source: payment._id,
          memo: `Commission payment ${reference}`,
          lines: [
            { account: LEDGER_ACCOUNT.PLATFORM_CASH, debit: amount },
            { account: LEDGER_ACCOUNT.COMMISSION_RECEIVABLE, credit: amount },
          ],
          actor,
          actorRole: 'admin',
          occurredAt: paidAt,
          session,
        });

        paymentId = payment._id;
      });
    } finally {
      await session.endSession();
    }

    return CommissionPayment.findById(paymentId);
  }

  /**
   * A correction is a mirror entry that names the entry it reverses. Nothing
   * is edited and nothing is deleted.
   */
  async function reverse({ entryId, reason, actor }) {
    const entry = await LedgerEntry.findById(entryId);
    if (!entry) throw new AppError('NOT_FOUND', 'Ledger entry not found');

    if (entry.type === LEDGER_ENTRY_TYPE.REVERSAL) {
      throw new AppError('LEDGER_ENTRY_NOT_REVERSIBLE', 'A reversal entry cannot be reversed');
    }

    const existing = await LedgerEntry.findOne({ reversalOf: entry._id });
    if (existing) {
      throw new AppError('LEDGER_ENTRY_NOT_REVERSIBLE', 'This entry was already reversed');
    }

    return post({
      type: LEDGER_ENTRY_TYPE.REVERSAL,
      seller: entry.seller,
      store: entry.store,
      order: entry.order,
      sellerOrder: entry.sellerOrder,
      reversalOf: entry._id,
      memo: reason ?? `Reversal of ${entry.type}`,
      lines: entry.lines.map((line) => ({
        account: line.account,
        debit: line.credit,
        credit: line.debit,
      })),
      actor,
      actorRole: 'admin',
    });
  }

  /** How much of one entry has already been mirrored back. */
  async function reversedTotal(entryId, session) {
    const [row] = await LedgerEntry.aggregate([
      { $match: { reversalOf: entryId } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]).session(session ?? null);

    return row?.total ?? 0;
  }

  /**
   * The commission mirror (OPEN-04, answered: the commission comes back on a
   * refund). The share is the refunded part of what was collected, rounded once,
   * so a full refund takes the whole commission back and a partial one takes only
   * its share. A seller with no commission entry has nothing to mirror.
   */
  async function reverseCommissionShare({
    sellerOrder,
    returnRequest,
    refunded,
    collected,
    actor,
    session,
    occurredAt,
  }) {
    const commission = await LedgerEntry.findOne({
      type: LEDGER_ENTRY_TYPE.COMMISSION,
      source: sellerOrder._id,
    }).session(session ?? null);

    if (!commission) return null;

    const target = Math.round((commission.amount * refunded) / collected);
    const share = Math.min(
      target,
      commission.amount - (await reversedTotal(commission._id, session)),
    );

    // Nothing left to give back, or nothing owed in the first place.
    if (share <= 0) return null;

    return post({
      type: LEDGER_ENTRY_TYPE.REVERSAL,
      seller: sellerOrder.seller,
      store: sellerOrder.store,
      order: sellerOrder.order,
      sellerOrder: sellerOrder._id,
      reversalOf: commission._id,
      source: returnRequest._id,
      memo: `Commission back on ${sellerOrder.number}: ${returnRequest.reason}`,
      lines: [
        { account: LEDGER_ACCOUNT.COMMISSION_REVENUE, debit: share },
        { account: LEDGER_ACCOUNT.COMMISSION_RECEIVABLE, credit: share },
      ],
      actor,
      actorRole: 'admin',
      occurredAt,
      session,
    });
  }

  /**
   * The seller gave the buyer their money back, and an admin has seen the proof
   * (OPEN-04). Two mirrors are posted in the same transaction, never an edit: the
   * collection entry, for the refunded amount (the cash in transit is gone and the
   * seller no longer owes it), and the commission entry, for the share of the
   * commission that belongs to the money given back. The platform keeps nothing on
   * a refunded sale, and the seller's net position after a full refund is zero.
   */
  async function postRefundReversal({
    sellerOrder,
    returnRequest,
    amount,
    actor,
    session,
    occurredAt,
  }) {
    const collection = await LedgerEntry.findOne({
      type: LEDGER_ENTRY_TYPE.COD_COLLECTION,
      source: sellerOrder._id,
    }).session(session ?? null);

    if (!collection) {
      throw new AppError(
        'LEDGER_ENTRY_NOT_REVERSIBLE',
        'This order has no collection entry to mirror',
      );
    }

    const refundedBefore = await reversedTotal(collection._id, session);

    if (amount > collection.amount - refundedBefore) {
      throw new AppError(
        'REFUND_EXCEEDS_COLLECTED',
        'The refund is more than the money actually collected on this order',
      );
    }

    const reversal = await post({
      type: LEDGER_ENTRY_TYPE.REVERSAL,
      seller: sellerOrder.seller,
      store: sellerOrder.store,
      order: sellerOrder.order,
      sellerOrder: sellerOrder._id,
      reversalOf: collection._id,
      source: returnRequest._id,
      memo: `Refund on ${sellerOrder.number}: ${returnRequest.reason}`,
      lines: [
        { account: LEDGER_ACCOUNT.SELLER_PAYABLE, debit: amount },
        { account: LEDGER_ACCOUNT.COD_IN_TRANSIT, credit: amount },
      ],
      actor,
      actorRole: 'admin',
      occurredAt,
      session,
    });

    await reverseCommissionShare({
      sellerOrder,
      returnRequest,
      refunded: refundedBefore + amount,
      collected: collection.amount,
      actor,
      session,
      occurredAt,
    });

    return reversal;
  }

  /**
   * How much of the collection on each seller order has been mirrored back, so
   * dues are not overstated.
   *
   * Only reversals of the collection count. A reversal is read by the entry it
   * undid: a commission handed back is not money the buyer got back, and taking
   * it off here would understate what the courier still holds.
   */
  async function refundedByOrder(sellerOrderIds) {
    if (sellerOrderIds.length === 0) return new Map();

    const reversals = await LedgerEntry.find({
      sellerOrder: { $in: sellerOrderIds },
      type: LEDGER_ENTRY_TYPE.REVERSAL,
    })
      .select('sellerOrder amount reversalOf')
      .lean();

    if (reversals.length === 0) return new Map();

    const collections = await LedgerEntry.find({
      _id: { $in: reversals.map((reversal) => reversal.reversalOf) },
      type: LEDGER_ENTRY_TYPE.COD_COLLECTION,
    })
      .select('_id')
      .lean();

    const collectionIds = new Set(collections.map((entry) => String(entry._id)));
    const totals = new Map();

    for (const reversal of reversals) {
      if (!collectionIds.has(String(reversal.reversalOf))) continue;

      const key = String(reversal.sellerOrder);
      totals.set(key, (totals.get(key) ?? 0) + reversal.amount);
    }

    return totals;
  }

  const DUES_STATUSES = [
    PAYMENT_STATUS.COLLECTED,
    PAYMENT_STATUS.REMITTED,
    PAYMENT_STATUS.DISPUTED,
  ];

  /** What the courier chain still owes this seller, order by order and aged. */
  async function duesFor({ seller }) {
    const orders = await SellerOrder.find({ seller, paymentStatus: { $in: DUES_STATUSES } })
      .select('number paymentStatus collectedAt collectedAmount')
      .lean();

    return buildDues({ orders, refunded: await refundedByOrder(orders.map((order) => order._id)) });
  }

  /** The same dues, per seller, for the admin who has to chase the couriers. */
  async function duesBySeller() {
    const orders = await SellerOrder.find({ paymentStatus: { $in: DUES_STATUSES } })
      .select('seller number paymentStatus collectedAt collectedAmount')
      .populate('seller', 'name email')
      .lean();

    const refunded = await refundedByOrder(orders.map((order) => order._id));
    const bySeller = new Map();

    for (const order of orders) {
      const key = String(order.seller?._id ?? order.seller);

      if (!bySeller.has(key)) bySeller.set(key, { seller: order.seller, orders: [] });
      bySeller.get(key).orders.push(order);
    }

    const sellers = [...bySeller.entries()]
      .map(([id, group]) => {
        const dues = buildDues({ orders: group.orders, refunded });

        return {
          seller: {
            id,
            name: group.seller?.name ?? null,
            email: group.seller?.email ?? null,
          },
          owedToSeller: dues.owedToSeller,
          withCourier: dues.withCourier,
          disputed: dues.disputed,
          claimedBySeller: dues.claimedBySeller,
          oldestAgeDays: dues.oldest?.ageDays ?? null,
        };
      })
      .sort((left, right) => right.owedToSeller.amount - left.owedToSeller.amount);

    return { sellers, totals: buildDues({ orders, refunded }) };
  }

  async function list({ seller, type, page = 1, limit = 20 }) {
    const query = {};
    if (seller) query.seller = seller;
    if (type) query.type = type;

    const [entries, total] = await Promise.all([
      LedgerEntry.find(query)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      LedgerEntry.countDocuments(query),
    ]);

    return { entries, meta: { page, limit, total, pages: Math.ceil(total / limit) } };
  }

  /** Every account's debits, credits and balance, plus the global balance check. */
  async function summary() {
    const entries = await LedgerEntry.find({});

    const accounts = Object.keys(LEDGER_ACCOUNT).map((key) => LEDGER_ACCOUNT[key]);
    const rows = accounts.map((account) => {
      let debits = 0;
      let credits = 0;

      for (const entry of entries) {
        for (const line of entry.lines) {
          if (line.account !== account) continue;
          debits += line.debit;
          credits += line.credit;
        }
      }

      return { account, debits, credits, balance: debits - credits };
    });

    const totalDebits = rows.reduce((total, row) => total + row.debits, 0);
    const totalCredits = rows.reduce((total, row) => total + row.credits, 0);

    return { accounts: rows, totalDebits, totalCredits, balanced: totalDebits === totalCredits };
  }

  /**
   * The admin's books for one period: what moved through the ledger between the
   * two days, and what the orders did in the same window. Read-only, computed
   * from the entries themselves so it can never disagree with them.
   *
   * The days are UTC days and both ends are inclusive: `to=2026-12-07` means
   * through the end of that day, not up to its first second.
   */
  async function reconciliation({ from, to }) {
    const start = new Date(`${from}T00:00:00.000Z`);
    const end = new Date(`${to}T23:59:59.999Z`);

    const entries = await LedgerEntry.find({ occurredAt: { $gte: start, $lte: end } })
      .select('type amount lines reversalOf')
      .lean();

    // A reversal is read by what it undid: money given back to a buyer is a
    // different line from commission the platform handed back.
    const reversedIds = entries
      .filter((entry) => entry.reversalOf)
      .map((entry) => entry.reversalOf);
    const reversedTypes = new Map();

    if (reversedIds.length > 0) {
      const originals = await LedgerEntry.find({ _id: { $in: reversedIds } })
        .select('type')
        .lean();

      for (const original of originals) reversedTypes.set(String(original._id), original.type);
    }

    const byType = new Map();
    const accounts = new Map(
      Object.values(LEDGER_ACCOUNT).map((account) => [account, { account, debits: 0, credits: 0 }]),
    );

    for (const entry of entries) {
      const row = byType.get(entry.type) ?? { type: entry.type, count: 0, amount: 0 };
      row.count += 1;
      row.amount += entry.amount;
      byType.set(entry.type, row);

      for (const line of entry.lines) {
        const account = accounts.get(line.account);
        account.debits += line.debit ?? 0;
        account.credits += line.credit ?? 0;
      }
    }

    const accountRows = [...accounts.values()].map((row) => ({
      ...row,
      balance: row.debits - row.credits,
    }));

    const totals = accountRows.reduce(
      (sum, row) => ({ debits: sum.debits + row.debits, credits: sum.credits + row.credits }),
      { debits: 0, credits: 0 },
    );

    function returnedFor(type) {
      const matching = entries.filter(
        (entry) =>
          entry.type === LEDGER_ENTRY_TYPE.REVERSAL &&
          reversedTypes.get(String(entry.reversalOf)) === type,
      );

      return {
        count: matching.length,
        amount: matching.reduce((sum, entry) => sum + entry.amount, 0),
      };
    }

    const orders = await SellerOrder.find({ createdAt: { $gte: start, $lte: end } })
      .select('status')
      .lean();

    const statuses = new Map();
    for (const order of orders) {
      statuses.set(order.status, (statuses.get(order.status) ?? 0) + 1);
    }

    const collected = await SellerOrder.find({ collectedAt: { $gte: start, $lte: end } })
      .select('collectedAmount')
      .lean();

    return {
      from,
      to,
      ledger: {
        entries: entries.length,
        byType: [...byType.values()].sort((left, right) => left.type.localeCompare(right.type)),
        accounts: accountRows,
        totals: { ...totals, balanced: totals.debits === totals.credits },
        returned: {
          toBuyers: returnedFor(LEDGER_ENTRY_TYPE.COD_COLLECTION),
          commission: returnedFor(LEDGER_ENTRY_TYPE.COMMISSION),
        },
      },
      orders: {
        placed: orders.length,
        byStatus: [...statuses.entries()]
          .map(([status, count]) => ({ status, count }))
          .sort((left, right) => left.status.localeCompare(right.status)),
        collected: {
          orders: collected.length,
          amount: collected.reduce((sum, order) => sum + (order.collectedAmount ?? 0), 0),
        },
      },
    };
  }

  /**
   * Every account's balance in one pass over the entries, read on its own normal
   * side: an asset is debits minus credits, a liability and revenue are credits
   * minus debits. Every number the dashboard shows is then positive when it is
   * healthy, instead of a revenue line that reads as a debt.
   *
   * The admin dashboard reads the platform's side of the books from here, so the
   * screen never has to know an account name or repeat the arithmetic itself.
   */
  async function balances() {
    const rows = await LedgerEntry.aggregate([
      { $unwind: '$lines' },
      {
        $group: {
          _id: '$lines.account',
          debits: { $sum: '$lines.debit' },
          credits: { $sum: '$lines.credit' },
        },
      },
    ]);

    const result = Object.fromEntries(Object.values(LEDGER_ACCOUNT).map((account) => [account, 0]));

    for (const row of rows) {
      const normalSide = LEDGER_ACCOUNTS[row._id]?.normalSide ?? 'debit';
      const signed = (row.debits ?? 0) - (row.credits ?? 0);
      result[row._id] = normalSide === 'credit' ? -signed : signed;
    }

    return result;
  }

  async function sellerStatement({ seller }) {
    const [entries, rate, receivable] = await Promise.all([
      LedgerEntry.find({ seller }).sort({ createdAt: -1 }).limit(100),
      resolveRate({ seller }),
      receivableFor({ seller }),
    ]);

    return { entries, rate, receivable };
  }

  return {
    resolveRate,
    commissionFor,
    setCommissionRate,
    listCommissionRates,
    postCollection,
    recordRemittance,
    reviewRemittance,
    recordCommissionPayment,
    receivableFor,
    reverse,
    postRefundReversal,
    duesFor,
    duesBySeller,
    list,
    summary,
    balances,
    reconciliation,
    sellerStatement,
  };
}
