import { AppError } from '../../shared/errors/app-error.js';
import { CURRENCY } from '../../shared/money/index.js';
import { Order } from '../order/order.model.js';
import { Store } from '../seller/store.model.js';
import { Notification } from './notification.model.js';
import { orderStatusCopy, shipmentStatusCopy } from './notification.copy.js';
import { EMAIL_STATUS, NOTIFICATION_TYPE } from './notification.types.js';

function idOf(value) {
  return value?._id ?? value;
}

/**
 * Notifications are written by the order module, inside the transaction that
 * changed the order, and emailed after it commits.
 *
 * That split is the whole point: a notification row and the status it describes
 * are committed together or not at all, so a rolled-back transition cannot leave
 * the customer told about something that did not happen. The email is I/O and
 * never belongs in a transaction, so it is dispatched afterwards from the rows
 * that exist.
 */
export function createNotificationService({ logger, mailer }) {
  async function storeNameFor({ store, sellerOrder, session }) {
    if (store?.name) return store.name;

    const found = await Store.findById(store ?? sellerOrder.store)
      .select('name')
      .session(session ?? null);

    return found?.name ?? 'المتجر';
  }

  async function write({ session, doc }) {
    const [created] = await Notification.create([doc], { session });

    return created;
  }

  /** The customer is told the moment the order exists, then at every step. */
  async function orderStatus({ sellerOrder, store, status, reason, shipping, session }) {
    const order = await Order.findById(sellerOrder.order)
      .select('number customer customerEmail itemsCount')
      .session(session ?? null);

    if (!order) return null;

    return write({
      session,
      doc: {
        recipient: order.customer,
        recipientEmail: order.customerEmail,
        type: NOTIFICATION_TYPE.ORDER_STATUS,
        order: order._id,
        sellerOrder: sellerOrder._id,
        store: idOf(store) ?? sellerOrder.store,
        data: {
          orderNumber: order.number,
          sellerOrderNumber: sellerOrder.number,
          storeName: await storeNameFor({ store, sellerOrder, session }),
          status,
          reason: reason ?? null,
          total: sellerOrder.total,
          currency: CURRENCY,
          shippingCompany: shipping?.shippingCompany ?? null,
          trackingNumber: shipping?.trackingNumber ?? null,
          trackingUrl: shipping?.trackingUrl ?? null,
        },
      },
    });
  }

  /**
   * The parcel's own trail, which is a different fact from the order's status:
   * the courier saying "on the way" is not the seller marking the order shipped,
   * and the customer is told both, because both are true.
   */
  async function shipmentStatus({ sellerOrder, store, shipment, status, note, session }) {
    const order = await Order.findById(sellerOrder.order)
      .select('number customer customerEmail itemsCount')
      .session(session ?? null);

    if (!order) return null;

    return write({
      session,
      doc: {
        recipient: order.customer,
        recipientEmail: order.customerEmail,
        type: NOTIFICATION_TYPE.SHIPMENT_STATUS,
        order: order._id,
        sellerOrder: sellerOrder._id,
        store: idOf(store) ?? sellerOrder.store,
        data: {
          orderNumber: order.number,
          sellerOrderNumber: sellerOrder.number,
          storeName: await storeNameFor({ store, sellerOrder, session }),
          status,
          note: note ?? null,
          total: sellerOrder.total,
          currency: CURRENCY,
          shippingCompany: shipment?.shippingCompany ?? null,
          trackingNumber: shipment?.trackingNumber ?? null,
          trackingUrl: shipment?.trackingUrl ?? null,
        },
      },
    });
  }

  /**
   * Email delivery for the rows a transition just wrote. A failure is recorded
   * on the row and logged; it never fails the order change that already
   * happened, and it never hides the notification the customer can still see.
   */
  async function dispatch(notifications) {
    const list = (notifications ?? []).filter(
      (notification) => notification && notification.email === EMAIL_STATUS.PENDING,
    );

    for (const notification of list) {
      try {
        const copy =
          notification.type === NOTIFICATION_TYPE.SHIPMENT_STATUS
            ? shipmentStatusCopy(notification.data)
            : orderStatusCopy(notification.data);

        await mailer.send({
          to: notification.recipientEmail,
          subject: copy.subject,
          text: copy.text,
          html: copy.html,
        });

        await Notification.updateOne(
          { _id: notification._id },
          { $set: { email: EMAIL_STATUS.SENT, emailedAt: new Date() } },
        );
      } catch (error) {
        logger.warn(
          { err: error, notification: String(notification._id) },
          'notification email failed',
        );

        await Notification.updateOne(
          { _id: notification._id },
          {
            $set: {
              email: EMAIL_STATUS.FAILED,
              emailError: String(error?.message ?? error).slice(0, 300),
            },
          },
        ).catch(() => {});
      }
    }
  }

  /**
   * The same sends, off the request's path.
   *
   * The rows are committed before this runs, so the customer already has the
   * notification in the app and the order already has its new status. What is
   * left is a mail server: fast when it is healthy, and able to hang for
   * minutes when it is not. Waiting for it inside the request is what made a
   * status change look like it never happened - the seller's screen gave up on
   * the answer long before the API had one, and then showed the old status for
   * a change that had already committed. A failure here is logged and left on
   * the row; it never fails the change that already happened.
   */
  function dispatchAfterCommit(notifications) {
    dispatch(notifications).catch((error) => {
      logger.warn({ err: error }, 'notification email dispatch failed');
    });
  }

  /** The customer's own inbox, newest first, with the unread count beside it. */
  async function list({ user, page, limit, unreadOnly }) {
    const recipient = idOf(user);
    const query = { recipient };
    if (unreadOnly) query.readAt = null;

    const [notifications, total, unread] = await Promise.all([
      Notification.find(query)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Notification.countDocuments(query),
      Notification.countDocuments({ recipient, readAt: null }),
    ]);

    return { notifications, total, unread };
  }

  async function unreadCount({ user }) {
    return Notification.countDocuments({ recipient: idOf(user), readAt: null });
  }

  async function markRead({ user, notificationId }) {
    const notification = await Notification.findOneAndUpdate(
      { _id: notificationId, recipient: idOf(user) },
      { $set: { readAt: new Date() } },
      { new: true },
    );

    if (!notification) throw new AppError('NOT_FOUND', 'Notification not found');

    return notification;
  }

  async function markAllRead({ user }) {
    const result = await Notification.updateMany(
      { recipient: idOf(user), readAt: null },
      { $set: { readAt: new Date() } },
    );

    return { marked: result.modifiedCount ?? 0 };
  }

  return {
    orderStatus,
    shipmentStatus,
    dispatch,
    dispatchAfterCommit,
    list,
    unreadCount,
    markRead,
    markAllRead,
  };
}
