import { randomBytes } from 'node:crypto';
import mongoose from 'mongoose';

import { AppError } from '../../shared/errors/app-error.js';
import { maskSecret } from '../../shared/utils/mask.js';
import { verifyPassword } from '../../shared/utils/password.js';
import { slugify } from '../../shared/utils/slug.js';
import { recordAuditEntry } from '../audit/audit-log.service.js';
import { CodRemittance } from '../ledger/cod-remittance.model.js';
import { SELLER_ORDER_STATUS, SELLER_ORDER_STATUS_VALUES } from '../order/order.states.js';
import { SellerOrder } from '../order/seller-order.model.js';
import { PRODUCT_STATUS, PRODUCT_STATUS_VALUES } from '../product/product.states.js';
import { Product } from '../product/product.model.js';
import { User } from '../user/user.model.js';
import { RETURN_STATUS } from '../return/return.states.js';
import { ReturnRequest } from '../return/return.model.js';
import { SellerProfile } from './seller-profile.model.js';
import { Store } from './store.model.js';
import {
  APPLICATION_STATUS,
  APPLICATION_TRANSITIONS,
  OPEN_APPLICATION_STATUSES,
  SELLER_STORE_TRANSITIONS,
  STORE_STATUS,
  STORE_TRANSITIONS,
  assertTransition,
} from './seller.states.js';

/** A store slug from a latin name, or a random one when the name is Arabic. */
function storeSlugFrom(name) {
  const base = slugify(name);

  return base.length >= 3 ? base : `store-${randomBytes(3).toString('hex')}`;
}

export function createSellerService({ logger, payoutEncryption, ledger, notifier = null }) {
  /** The account number is encrypted before it ever reaches the database. */
  function encryptPayoutMethod(payout) {
    return {
      ...payout,
      accountNumber: payoutEncryption.encrypt(payout.accountNumber),
    };
  }

  /**
   * The payout account after an edit that may not carry a number.
   *
   * The settings screen shows the last four digits and asks for the field only
   * when the account changes, so a save without one keeps what is on file. A
   * number is never carried across a change of type: a wallet number is not a
   * bank account, and the seller has to give the new one.
   */
  function mergePayoutMethod(stored, incoming) {
    if (incoming.accountNumber) return encryptPayoutMethod(incoming);

    if (!stored?.accountNumber) {
      throw new AppError('VALIDATION_ERROR', 'Enter the account the money should go to.', {
        details: [
          { field: 'payoutMethod.accountNumber', message: 'The account number is required' },
        ],
      });
    }

    if (stored.type !== incoming.type) {
      throw new AppError('VALIDATION_ERROR', 'Enter the new account number for the new type.', {
        details: [
          {
            field: 'payoutMethod.accountNumber',
            message: 'A new number is needed when the account type changes',
          },
        ],
      });
    }

    return { ...stored, type: incoming.type, accountName: incoming.accountName };
  }

  /**
   * Where the money goes, changed on its own.
   *
   * Separate from the application on purpose: an approved application cannot be
   * edited any more, and the payout destination is the seller's to keep current
   * for as long as they sell. The password is asked for here rather than taken
   * from the session, because a stolen session is exactly how a payout account
   * gets moved, and it is checked against the account, not a cookie.
   */
  async function changePayout({ user, data }) {
    const profile = await SellerProfile.findOne({ user: user._id });
    if (!profile) throw new AppError('NOT_FOUND', 'You have not applied to sell yet');

    const account = await User.findById(user._id).select('+passwordHash email name');

    // An account made through Google has no password to check. It is refused
    // here rather than silently trusted: the seller has to set one first.
    const matches = account?.passwordHash
      ? await verifyPassword(data.password, account.passwordHash)
      : false;

    if (!matches) {
      throw new AppError('PASSWORD_MISMATCH', 'That password is not right', {
        details: [{ field: 'password', message: 'The password does not match the account' }],
      });
    }

    const beforeNumber = readPayoutAccountNumber(profile);

    profile.payoutMethod = mergePayoutMethod(profile.payoutMethod, {
      type: data.type,
      accountName: data.accountName,
      ...(data.accountNumber ? { accountNumber: data.accountNumber } : {}),
    });

    await profile.save();

    const afterNumber = data.accountNumber ?? beforeNumber;

    // Who moved the money, from what to what, in the masked form only: the
    // entry has to answer "when did this change" without holding the number.
    await recordAuditEntry({
      actor: user,
      action: 'seller.payout.change',
      resourceType: 'SellerProfile',
      resourceId: profile._id,
      metadata: {
        type: profile.payoutMethod.type,
        from: maskSecret(beforeNumber),
        to: maskSecret(afterNumber),
      },
    });

    if (notifier?.payoutChanged) {
      await notifier.payoutChanged({
        email: account?.email ?? null,
        storeName: profile.storeName ?? null,
        masked: maskSecret(afterNumber),
      });
    }

    return profile;
  }

  /**
   * The decrypted number, for the serializer to decide what may leave the API.
   * A value that cannot be read (key rotated, tampered, or written before
   * encryption existed) comes back as null and is logged, never as ciphertext.
   */
  function readPayoutAccountNumber(profile) {
    const stored = profile?.payoutMethod?.accountNumber;
    if (!stored) return null;

    try {
      return payoutEncryption.decrypt(stored);
    } catch (error) {
      logger.error(
        { err: error, sellerProfileId: profile?._id ? String(profile._id) : null },
        'the payout account number could not be decrypted',
      );
      return null;
    }
  }

  async function uniqueSlug(name) {
    const base = storeSlugFrom(name);

    for (let attempt = 0; attempt < 5; attempt += 1) {
      const candidate = attempt === 0 ? base : `${base}-${randomBytes(2).toString('hex')}`;
      const taken = await SellerProfile.exists({ storeSlug: candidate });
      if (!taken) return candidate;
    }

    throw new AppError('INTERNAL_ERROR', 'Could not allocate a store slug');
  }

  async function submitApplication({ user, data }) {
    if (!user.emailVerifiedAt) {
      throw new AppError(
        'EMAIL_NOT_VERIFIED',
        'Confirm your email address before applying to sell',
      );
    }

    const existing = await SellerProfile.findOne({ user: user._id });
    if (existing) throw new AppError('SELLER_APPLICATION_EXISTS');

    const profile = await SellerProfile.create({
      user: user._id,
      storeName: data.storeName,
      storeSlug: await uniqueSlug(data.storeName),
      storeDescription: data.storeDescription,
      phone: data.phone,
      payoutMethod: encryptPayoutMethod(data.payoutMethod),
      termsAcceptedAt: new Date(),
      status: APPLICATION_STATUS.PENDING,
      submittedAt: new Date(),
    });

    const populated = await profile.populate('user', 'name email emailVerifiedAt');

    // The desk hears about it the moment the application exists: the decision
    // is the admin's, and until now nobody told them there was one to make.
    if (notifier) {
      const rows = await notifier.applicationSubmitted({ profile: populated, applicant: user });
      notifier.dispatchAfterCommit(rows);
    }

    return populated;
  }

  async function getMyApplication({ user }) {
    const profile = await SellerProfile.findOne({ user: user._id });
    const store = profile ? await Store.findOne({ owner: user._id }) : null;

    return { profile, store };
  }

  async function updateApplication({ user, data }) {
    const profile = await SellerProfile.findOne({ user: user._id });

    if (!profile) throw new AppError('NOT_FOUND', 'You have not applied to sell yet');

    if (!OPEN_APPLICATION_STATUSES.includes(profile.status)) {
      throw new AppError(
        'INVALID_STATE_TRANSITION',
        `Your application is "${profile.status}" and can no longer be edited`,
      );
    }

    const resubmitting = profile.status === APPLICATION_STATUS.MORE_INFORMATION_REQUIRED;

    if (data.storeName !== undefined) profile.storeName = data.storeName;
    if (data.storeDescription !== undefined) profile.storeDescription = data.storeDescription;
    if (data.phone !== undefined) profile.phone = data.phone;
    if (data.payoutMethod !== undefined) {
      profile.payoutMethod = mergePayoutMethod(profile.payoutMethod, data.payoutMethod);
    }

    if (resubmitting) {
      assertTransition(
        APPLICATION_TRANSITIONS,
        profile.status,
        APPLICATION_STATUS.PENDING,
        'The application',
      );
      profile.status = APPLICATION_STATUS.PENDING;
      profile.submittedAt = new Date();
    }

    await profile.save();

    return profile;
  }

  /**
   * The panel's first screen: what needs the seller right now, counted from the
   * records themselves rather than from a cached figure that can drift. One read
   * and one round trip, so a seller does not page four lists to find out whether
   * anything is waiting on them.
   *
   * The counts are the seller's own moves only: an admin's suspension or a
   * courier's tracking event is not a task the seller can act on, so it is not
   * in needsAction.
   */
  async function overview({ user, store }) {
    const [orderCounts, productCounts, outOfStock, returnsAwaiting, dues, lastRemittance] =
      await Promise.all([
        SellerOrder.aggregate([
          { $match: { store: store._id } },
          { $group: { _id: '$status', count: { $sum: 1 } } },
        ]),
        Product.aggregate([
          { $match: { store: store._id } },
          { $group: { _id: '$status', count: { $sum: 1 } } },
        ]),
        Product.countDocuments({
          store: store._id,
          status: PRODUCT_STATUS.PUBLISHED,
          variants: { $not: { $elemMatch: { isActive: true, stock: { $gt: 0 } } } },
        }),
        ReturnRequest.countDocuments({ store: store._id, status: RETURN_STATUS.REQUESTED }),
        ledger.duesFor({ seller: user.id ?? user._id }),
        CodRemittance.findOne({ store: store._id }).sort({ remittedAt: -1, createdAt: -1 }),
      ]);

    const byStatus = Object.fromEntries(SELLER_ORDER_STATUS_VALUES.map((status) => [status, 0]));
    for (const row of orderCounts) byStatus[row._id] = row.count;

    const products = Object.fromEntries(PRODUCT_STATUS_VALUES.map((status) => [status, 0]));
    for (const row of productCounts) products[row._id] = row.count;

    return {
      orders: {
        total: SELLER_ORDER_STATUS_VALUES.reduce((sum, status) => sum + byStatus[status], 0),
        byStatus,
        needsAction: {
          toConfirm: byStatus[SELLER_ORDER_STATUS.PENDING],
          toShip:
            byStatus[SELLER_ORDER_STATUS.CONFIRMED] + byStatus[SELLER_ORDER_STATUS.PROCESSING],
        },
      },
      returns: { awaitingDecision: returnsAwaiting },
      products: { ...products, outOfStock },
      money: {
        owedToSeller: dues.owedToSeller,
        disputed: dues.disputed,
        oldest: dues.oldest,
        lastRemittance: lastRemittance
          ? {
              id: String(lastRemittance._id),
              amount: lastRemittance.amount,
              status: lastRemittance.status,
              remittedAt: lastRemittance.remittedAt,
            }
          : null,
      },
    };
  }

  async function listApplications({ status, page, limit }) {
    const filter = status ? { status } : {};

    const [items, total] = await Promise.all([
      SellerProfile.find(filter)
        .sort({ submittedAt: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('user', 'name email emailVerifiedAt'),
      SellerProfile.countDocuments(filter),
    ]);

    return { items, meta: { page, limit, total, pages: Math.ceil(total / limit) } };
  }

  async function getApplication({ applicationId }) {
    const profile = await SellerProfile.findById(applicationId).populate(
      'user',
      'name email emailVerifiedAt',
    );

    if (!profile) throw new AppError('NOT_FOUND', 'Application not found');

    return profile;
  }

  async function approveApplication({ admin, applicationId }) {
    const profile = await SellerProfile.findById(applicationId);
    if (!profile) throw new AppError('NOT_FOUND', 'Application not found');

    assertTransition(
      APPLICATION_TRANSITIONS,
      profile.status,
      APPLICATION_STATUS.APPROVED,
      'The application',
    );

    const session = await mongoose.startSession();
    let store;

    try {
      await session.withTransaction(async () => {
        // Claim the application atomically: a second approval in parallel
        // cannot get past this line.
        const claimed = await SellerProfile.findOneAndUpdate(
          { _id: applicationId, status: { $in: OPEN_APPLICATION_STATUSES } },
          {
            $set: {
              status: APPLICATION_STATUS.APPROVED,
              reviewedBy: admin._id,
              reviewedAt: new Date(),
            },
            $unset: { decisionReason: '' },
          },
          { new: true, session },
        );

        if (!claimed) {
          throw new AppError('INVALID_STATE_TRANSITION', 'This application was already decided');
        }

        const [created] = await Store.create(
          [
            {
              owner: claimed.user,
              profile: claimed._id,
              name: claimed.storeName,
              slug: claimed.storeSlug,
              description: claimed.storeDescription,
              phone: claimed.phone,
              status: STORE_STATUS.ACTIVE,
              statusChangedAt: new Date(),
            },
          ],
          { session },
        );

        store = created;
        claimed.store = created._id;
        await claimed.save({ session });
      });
    } finally {
      await session.endSession();
    }

    await recordAuditEntry({
      actor: admin,
      action: 'seller.application.approve',
      resourceType: 'SellerApplication',
      resourceId: applicationId,
      metadata: { storeId: String(store._id), storeName: store.name },
    });

    const decided = await SellerProfile.findById(applicationId);

    // The applicant is told the answer where they will see it, not by a screen
    // they would have to think to open.
    if (notifier) {
      const rows = await notifier.applicationDecided({ profile: decided, decision: 'approved' });
      notifier.dispatchAfterCommit(rows);
    }

    return { profile: decided, store };
  }

  async function rejectApplication({ admin, applicationId, reason }) {
    const profile = await SellerProfile.findById(applicationId);
    if (!profile) throw new AppError('NOT_FOUND', 'Application not found');

    assertTransition(
      APPLICATION_TRANSITIONS,
      profile.status,
      APPLICATION_STATUS.REJECTED,
      'The application',
    );

    const updated = await SellerProfile.findOneAndUpdate(
      { _id: applicationId, status: { $in: OPEN_APPLICATION_STATUSES } },
      {
        $set: {
          status: APPLICATION_STATUS.REJECTED,
          reviewedBy: admin._id,
          reviewedAt: new Date(),
          decisionReason: reason,
        },
      },
      { new: true },
    );

    if (!updated) {
      throw new AppError('INVALID_STATE_TRANSITION', 'This application was already decided');
    }

    await recordAuditEntry({
      actor: admin,
      action: 'seller.application.reject',
      resourceType: 'SellerApplication',
      resourceId: applicationId,
      metadata: { reason },
    });

    if (notifier) {
      const rows = await notifier.applicationDecided({
        profile: updated,
        decision: 'rejected',
        note: reason,
      });
      notifier.dispatchAfterCommit(rows);
    }

    return updated;
  }

  async function requestInformation({ admin, applicationId, message }) {
    const profile = await SellerProfile.findById(applicationId);
    if (!profile) throw new AppError('NOT_FOUND', 'Application not found');

    assertTransition(
      APPLICATION_TRANSITIONS,
      profile.status,
      APPLICATION_STATUS.MORE_INFORMATION_REQUIRED,
      'The application',
    );

    const updated = await SellerProfile.findOneAndUpdate(
      { _id: applicationId, status: { $in: OPEN_APPLICATION_STATUSES } },
      {
        $set: {
          status: APPLICATION_STATUS.MORE_INFORMATION_REQUIRED,
          reviewedBy: admin._id,
          reviewedAt: new Date(),
          decisionReason: message,
        },
      },
      { new: true },
    );

    if (!updated) {
      throw new AppError('INVALID_STATE_TRANSITION', 'This application was already decided');
    }

    await recordAuditEntry({
      actor: admin,
      action: 'seller.application.request_information',
      resourceType: 'SellerApplication',
      resourceId: applicationId,
      metadata: { message },
    });

    if (notifier) {
      const rows = await notifier.applicationDecided({
        profile: updated,
        decision: 'more_information',
        note: message,
      });
      notifier.dispatchAfterCommit(rows);
    }

    return updated;
  }

  async function getMyStore({ user }) {
    const store = await Store.findOne({ owner: user._id });
    if (!store) throw new AppError('SELLER_NOT_APPROVED', 'You do not have a store yet');

    return store;
  }

  async function updateStore({ user, data }) {
    const store = await getMyStore({ user });

    if (data.name !== undefined) store.name = data.name;
    if (data.description !== undefined) store.description = data.description;
    if (data.phone !== undefined) store.phone = data.phone;

    await store.save();

    return store;
  }

  async function updateShipping({ user, data }) {
    const store = await getMyStore({ user });

    store.shippingRates = new Map(Object.entries(data.rates));

    // The duration is the promise the checkout shows the buyer, so it is only
    // written when the seller actually said it (OPEN-07).
    if (data.duration !== undefined) {
      store.shippingDuration = data.duration;
    }

    if (data.defaultCompany !== undefined) {
      // A default the seller cannot ship with would be a promise the first
      // order breaks, so it has to be one of the couriers this store registered.
      const registered = (store.shippingCompanies ?? []).some(
        (company) => company.name === data.defaultCompany,
      );

      if (data.defaultCompany && !registered) {
        throw new AppError(
          'SHIPPING_COMPANY_UNKNOWN',
          'Choose a shipping company from your own list',
          { details: [{ field: 'defaultCompany', message: 'Not one of your shipping companies' }] },
        );
      }

      store.defaultShippingCompany = data.defaultCompany || undefined;
    }

    await store.save();

    return store;
  }

  async function setOwnStoreStatus({ user, to }) {
    const store = await getMyStore({ user });

    // A seller can close and reopen their own store, but never undo a
    // suspension: that decision belongs to the admin who made it.
    assertTransition(SELLER_STORE_TRANSITIONS, store.status, to, 'The store');

    const update = { $set: { status: to, statusChangedAt: new Date() } };
    if (to === STORE_STATUS.ACTIVE) update.$unset = { statusReason: '' };

    const updated = await Store.findOneAndUpdate({ _id: store._id, status: store.status }, update, {
      new: true,
    });

    if (!updated) throw new AppError('INVALID_STATE_TRANSITION', 'The store changed meanwhile');

    logger.info(
      { storeId: String(store._id), from: store.status, to },
      'seller changed store state',
    );

    return updated;
  }

  async function listStores({ status, page, limit }) {
    const filter = status ? { status } : {};

    const [items, total] = await Promise.all([
      Store.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Store.countDocuments(filter),
    ]);

    return { items, meta: { page, limit, total, pages: Math.ceil(total / limit) } };
  }

  async function suspendStore({ admin, storeId, reason }) {
    const store = await Store.findById(storeId);
    if (!store) throw new AppError('NOT_FOUND', 'Store not found');

    assertTransition(STORE_TRANSITIONS, store.status, STORE_STATUS.SUSPENDED, 'The store');

    const updated = await Store.findOneAndUpdate(
      { _id: storeId, status: STORE_STATUS.ACTIVE },
      {
        $set: {
          status: STORE_STATUS.SUSPENDED,
          statusReason: reason,
          statusChangedAt: new Date(),
        },
      },
      { new: true },
    );

    if (!updated) throw new AppError('INVALID_STATE_TRANSITION', 'The store changed meanwhile');

    await recordAuditEntry({
      actor: admin,
      action: 'store.suspend',
      resourceType: 'Store',
      resourceId: storeId,
      metadata: { reason },
    });

    return updated;
  }

  async function reactivateStoreAsAdmin({ admin, storeId }) {
    const store = await Store.findById(storeId);
    if (!store) throw new AppError('NOT_FOUND', 'Store not found');

    assertTransition(STORE_TRANSITIONS, store.status, STORE_STATUS.ACTIVE, 'The store');

    const updated = await Store.findOneAndUpdate(
      { _id: storeId, status: STORE_STATUS.SUSPENDED },
      {
        $set: { status: STORE_STATUS.ACTIVE, statusChangedAt: new Date() },
        $unset: { statusReason: '' },
      },
      { new: true },
    );

    if (!updated) throw new AppError('INVALID_STATE_TRANSITION', 'The store changed meanwhile');

    await recordAuditEntry({
      actor: admin,
      action: 'store.reactivate',
      resourceType: 'Store',
      resourceId: storeId,
    });

    return updated;
  }

  /**
   * The courier list replaces the whole list: it is short, it is edited on one
   * screen, and a merge would leave companies nobody can delete.
   */
  async function updateShippingCompanies({ user, data }) {
    const store = await Store.findOne({ owner: user?.id ?? user?._id });
    if (!store) throw new AppError('SELLER_NOT_APPROVED', 'You do not have a store yet');

    store.shippingCompanies = data.companies;

    // Removing the courier that was the default leaves no default behind: a
    // name the store no longer works with is not a courier it can ship with.
    if (
      store.defaultShippingCompany &&
      !data.companies.some((company) => company.name === store.defaultShippingCompany)
    ) {
      store.defaultShippingCompany = undefined;
    }

    await store.save();

    return store;
  }

  /**
   * The counts the panel's own rail shows: what is waiting on the shop, read
   * from the same records the dashboard counts, so a badge and the screen it
   * stands for can never disagree.
   */
  async function badges({ store }) {
    const [orderCounts, outOfStock, returnsAwaiting] = await Promise.all([
      SellerOrder.aggregate([
        { $match: { store: store._id } },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      Product.countDocuments({
        store: store._id,
        status: PRODUCT_STATUS.PUBLISHED,
        variants: { $not: { $elemMatch: { isActive: true, stock: { $gt: 0 } } } },
      }),
      ReturnRequest.countDocuments({ store: store._id, status: RETURN_STATUS.REQUESTED }),
    ]);

    const byStatus = Object.fromEntries(orderCounts.map((row) => [row._id, row.count]));

    return {
      orders:
        (byStatus[SELLER_ORDER_STATUS.PENDING] ?? 0) +
        (byStatus[SELLER_ORDER_STATUS.CONFIRMED] ?? 0) +
        (byStatus[SELLER_ORDER_STATUS.PROCESSING] ?? 0),
      returns: returnsAwaiting,
      products: outOfStock,
    };
  }

  return {
    overview,
    badges,
    updateShippingCompanies,
    readPayoutAccountNumber,
    changePayout,
    submitApplication,
    getMyApplication,
    updateApplication,
    listApplications,
    getApplication,
    approveApplication,
    rejectApplication,
    requestInformation,
    getMyStore,
    updateStore,
    updateShipping,
    setOwnStoreStatus,
    listStores,
    suspendStore,
    reactivateStoreAsAdmin,
  };
}
