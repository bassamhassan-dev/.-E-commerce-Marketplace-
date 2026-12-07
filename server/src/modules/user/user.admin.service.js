import { randomUUID } from 'node:crypto';

import { AppError } from '../../shared/errors/app-error.js';
import { ROLES } from '../../shared/constants/index.js';
import { hashPassword } from '../../shared/utils/password.js';
import { recordAuditEntry } from '../audit/audit-log.service.js';
import { Session } from '../auth/session.model.js';
import { Order } from '../order/order.model.js';
import { SellerOrder } from '../order/seller-order.model.js';
import { SELLER_ORDER_STATUS } from '../order/order.states.js';
import { Store } from '../seller/store.model.js';
import { STORE_STATUS } from '../seller/seller.states.js';
import { User } from './user.model.js';

/** Orders in these states are finished; anything else still needs the account. */
const CLOSED_ORDER_STATUSES = [
  SELLER_ORDER_STATUS.DELIVERED,
  SELLER_ORDER_STATUS.CANCELLED,
  SELLER_ORDER_STATUS.RETURNED,
];

/**
 * The admin's control over accounts: suspend, reactivate, change a role, and
 * delete. Every action here is one admin decision, it is written to the audit
 * log, and the guardrails live in this file rather than in the routes so that
 * a second caller cannot skip them.
 */
export function createUserAdminService({ logger, config }) {
  async function find(id) {
    const user = await User.findById(id);
    if (!user) throw new AppError('NOT_FOUND', 'Account not found');

    return user;
  }

  function audit(req, action, resourceId, metadata) {
    return recordAuditEntry({
      actor: req.user,
      action,
      resourceType: 'user',
      resourceId,
      method: req.method,
      path: req.originalUrl,
      requestId: req.id,
      ip: req.ip,
      metadata,
    });
  }

  async function otherActiveAdmins(user) {
    return User.countDocuments({
      _id: { $ne: user._id },
      role: ROLES.ADMIN,
      status: 'active',
      deletedAt: null,
    });
  }

  async function suspendStores(user) {
    await Store.updateMany(
      { owner: user._id, status: STORE_STATUS.ACTIVE },
      {
        $set: {
          status: STORE_STATUS.SUSPENDED,
          suspendedByAccount: true,
          statusChangedAt: new Date(),
        },
      },
    );
  }

  async function restoreStores(user) {
    await Store.updateMany(
      { owner: user._id, status: STORE_STATUS.SUSPENDED, suspendedByAccount: true },
      {
        $set: {
          status: STORE_STATUS.ACTIVE,
          suspendedByAccount: false,
          statusChangedAt: new Date(),
        },
      },
    );
  }

  /** True when this account is still on the hook for an order, buying or selling. */
  async function hasOpenOrders(user) {
    const selling = await SellerOrder.exists({
      seller: user._id,
      status: { $nin: CLOSED_ORDER_STATUSES },
    });
    if (selling) return true;

    const own = await Order.find({ customer: user._id }).select('_id').lean();
    if (own.length === 0) return false;

    return Boolean(
      await SellerOrder.exists({
        order: { $in: own.map((order) => order._id) },
        status: { $nin: CLOSED_ORDER_STATUSES },
      }),
    );
  }

  return {
    async list(query) {
      const filter = {};

      if (query.search) {
        const pattern = new RegExp(query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
        filter.$or = [{ name: pattern }, { email: pattern }];
      }
      if (query.role) filter.role = query.role;
      if (query.status === 'deleted') filter.deletedAt = { $ne: null };
      if (query.status === 'active') {
        filter.deletedAt = null;
        filter.status = 'active';
      }
      if (query.status === 'suspended') {
        filter.deletedAt = null;
        filter.status = 'suspended';
      }

      const [rows, total] = await Promise.all([
        User.find(filter)
          .sort({ createdAt: -1 })
          .skip((query.page - 1) * query.limit)
          .limit(query.limit),
        User.countDocuments(filter),
      ]);

      return { rows, total, page: query.page, limit: query.limit };
    },

    async suspend(req, id, { reason }) {
      const user = await find(id);

      if (String(user._id) === String(req.user._id)) throw new AppError('SELF_TARGET_FORBIDDEN');
      if (user.deletedAt) throw new AppError('ACCOUNT_DELETED');

      user.status = 'suspended';
      user.suspendedAt = new Date();
      user.suspensionReason = reason ?? null;
      await user.save();

      // The stop has to reach the places the account was already using: its
      // sessions and its storefront.
      await Session.deleteMany({ user: user._id });
      await suspendStores(user);
      await audit(req, 'user.suspend', user._id, { reason: reason ?? null });
      logger.info({ userId: String(user._id) }, 'account suspended');

      return user;
    },

    async reactivate(req, id) {
      const user = await find(id);

      if (user.deletedAt) throw new AppError('ACCOUNT_DELETED');

      user.status = 'active';
      user.suspendedAt = null;
      user.suspensionReason = null;
      await user.save();

      await restoreStores(user);
      await audit(req, 'user.reactivate', user._id, {});
      logger.info({ userId: String(user._id) }, 'account reactivated');

      return user;
    },

    /**
     * Replaces the account's own capability list.
     *
     * Replacement rather than add and remove: the panel sends the whole list it
     * shows, so what an admin sees on the screen is exactly what the account
     * holds afterwards.
     */
    async setPermissions(req, id, { permissions }) {
      const user = await find(id);

      if (user.deletedAt) throw new AppError('ACCOUNT_DELETED');

      const previous = [...(user.permissions ?? [])];
      user.permissions = permissions;
      await user.save();

      await audit(req, 'user.permissions', user._id, { from: previous, to: permissions });

      return user;
    },

    async changeRole(req, id, { role }) {
      const user = await find(id);

      if (user.deletedAt) throw new AppError('ACCOUNT_DELETED');
      if (user.role === role) return user;

      const demoting = user.role === ROLES.ADMIN;
      if (demoting && String(user._id) === String(req.user._id)) {
        throw new AppError('SELF_TARGET_FORBIDDEN');
      }
      if (demoting && (await otherActiveAdmins(user)) === 0) throw new AppError('LAST_ADMIN');

      const previous = user.role;
      user.role = role;
      await user.save();

      await audit(req, 'user.role', user._id, { from: previous, to: role });

      return user;
    },

    async remove(req, id) {
      const user = await find(id);

      if (String(user._id) === String(req.user._id)) throw new AppError('SELF_TARGET_FORBIDDEN');
      if (user.deletedAt) throw new AppError('ACCOUNT_DELETED');
      if (user.role === ROLES.ADMIN && (await otherActiveAdmins(user)) === 0) {
        throw new AppError('LAST_ADMIN');
      }
      if (await hasOpenOrders(user)) throw new AppError('USER_HAS_OPEN_ORDERS');

      // Anonymised, not erased: the order rows, the ledger and the audit log
      // keep pointing at this id, and nothing on it names the person any more.
      user.name = 'حساب محذوف';
      user.email = `deleted-${user._id}@deleted.invalid`;
      user.passwordHash = await hashPassword(randomUUID(), config.auth.bcryptRounds);
      user.googleId = undefined;
      user.emailVerifiedAt = null;
      user.emailVerificationTokenHash = undefined;
      user.passwordResetTokenHash = undefined;
      user.status = 'suspended';
      user.suspendedAt = new Date();
      user.deletedAt = new Date();
      user.deletedBy = req.user._id;
      await user.save();

      await Session.deleteMany({ user: user._id });
      await Store.updateMany(
        { owner: user._id },
        {
          $set: {
            status: STORE_STATUS.DEACTIVATED,
            suspendedByAccount: false,
            statusChangedAt: new Date(),
          },
        },
      );
      await audit(req, 'user.delete', user._id, {});

      return user;
    },
  };
}
