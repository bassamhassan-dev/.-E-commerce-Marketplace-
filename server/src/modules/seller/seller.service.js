import { randomBytes } from 'node:crypto';
import mongoose from 'mongoose';

import { AppError } from '../../shared/errors/app-error.js';
import { slugify } from '../../shared/utils/slug.js';
import { recordAuditEntry } from '../audit/audit-log.service.js';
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

export function createSellerService({ logger, payoutEncryption }) {
  /** The account number is encrypted before it ever reaches the database. */
  function encryptPayoutMethod(payout) {
    return {
      ...payout,
      accountNumber: payoutEncryption.encrypt(payout.accountNumber),
    };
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

    return profile.populate('user', 'name email emailVerifiedAt');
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
      profile.payoutMethod = encryptPayoutMethod(data.payoutMethod);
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

    return { profile: await SellerProfile.findById(applicationId), store };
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
    await store.save();

    return store;
  }

  return {
    updateShippingCompanies,
    readPayoutAccountNumber,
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
