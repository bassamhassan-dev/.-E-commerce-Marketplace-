import { AppError } from '../../shared/errors/app-error.js';
import { CURRENCY } from '../../shared/money/index.js';
import { Order } from '../order/order.model.js';
import { Store } from '../seller/store.model.js';
import { User } from '../user/user.model.js';
import { Notification } from './notification.model.js';
import { orderStatusCopy, payoutChangedCopy, shipmentStatusCopy } from './notification.copy.js';
import { serializeNotification } from './notification.serializer.js';
import { EMAIL_STATUS, NOTIFICATION_TYPE, RECIPIENT_ROLE } from './notification.types.js';

function idOf(value) {
  return value?._id ?? value;
}

/**
 * Notifications are written by the module that changed something, inside the
 * transaction that changed it, and pushed and emailed after it commits.
 *
 * That split is the whole point: a notification row and the fact it describes
 * are committed together or not at all, so a rolled-back transition cannot leave
 * someone told about something that did not happen. Email is I/O and never
 * belongs in a transaction, so it is dispatched afterwards from the rows that
 * exist; the push rides the socket the app already has.
 *
 * One table carries every audience. The buyer hears about their order and their
 * parcel, the seller about the work that is theirs, the admin about the desk.
 */
export function createNotificationService({ logger, mailer, events = null }) {
  async function storeNameFor({ store, sellerOrder, session }) {
    if (store?.name) return store.name;

    const found = await Store.findById(store ?? sellerOrder?.store)
      .select('name')
      .session(session ?? null);

    return found?.name ?? 'المتجر';
  }

  async function write({ session, doc }) {
    const [created] = await Notification.create([doc], { session: session ?? null });

    return created;
  }

  async function writeMany({ session, docs }) {
    if (!docs.length) return [];

    // Mongoose refuses a multi-document insert inside a session unless it is ordered:
    // the rows are one fact told to several people, so a partial insert would be a lie.
    return Notification.create(docs, { session: session ?? null, ordered: true });
  }

  /**
   * The people who run the marketplace. An admin who is suspended or deleted is
   * not one of them: a row written to an account nobody can open is not a
   * notification, it is a leak of noise.
   */
  async function adminRecipients() {
    const rows = await User.find({ role: 'admin' }).select('_id email status deletedAt').lean();

    return rows.filter((row) => row.status !== 'suspended' && !row.deletedAt);
  }

  /** The same fact, once per admin. In-app only: the desk is not an inbox. */
  async function forAdmins({ session, doc }) {
    const admins = await adminRecipients();

    return writeMany({
      session,
      docs: admins.map((admin) => ({
        ...doc,
        recipient: admin._id,
        recipientRole: RECIPIENT_ROLE.ADMIN,
        recipientEmail: null,
        email: EMAIL_STATUS.NOT_REQUIRED,
      })),
    });
  }

  /* ------------------------------------------------------------------ buyer */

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
        recipientRole: RECIPIENT_ROLE.CUSTOMER,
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
        email: EMAIL_STATUS.PENDING,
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
        recipientRole: RECIPIENT_ROLE.CUSTOMER,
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
        email: EMAIL_STATUS.PENDING,
      },
    });
  }

  /* ----------------------------------------------------------------- seller */

  /**
   * An order arrived in a shop. This is the one notification a seller cannot do
   * without: the work starts when the row lands, and until now nothing told them.
   */
  async function newOrder({ sellerOrder, store, order, customerName, session }) {
    if (!sellerOrder?.seller) return [];

    const parent =
      order ??
      (await Order.findById(sellerOrder.order)
        .select('number')
        .session(session ?? null));

    return [
      await write({
        session,
        doc: {
          recipient: sellerOrder.seller,
          recipientRole: RECIPIENT_ROLE.SELLER,
          type: NOTIFICATION_TYPE.NEW_ORDER,
          order: sellerOrder.order,
          sellerOrder: sellerOrder._id,
          store: idOf(store) ?? sellerOrder.store,
          data: {
            orderNumber: parent?.number ?? null,
            sellerOrderNumber: sellerOrder.number,
            storeName: await storeNameFor({ store, sellerOrder, session }),
            customerName: customerName ?? null,
            itemsCount: sellerOrder.items?.length ?? 0,
            total: sellerOrder.total,
            currency: CURRENCY,
          },
        },
      }),
    ];
  }

  /**
   * Someone else moved the seller's order - an admin cancelling it, or the
   * system closing it after a return. The seller's own moves are not news to
   * them, so those are never written here.
   */
  async function sellerOrderStatus({ sellerOrder, store, status, reason, actorRole, session }) {
    if (!sellerOrder?.seller) return [];

    const parent = await Order.findById(sellerOrder.order)
      .select('number')
      .session(session ?? null);

    return [
      await write({
        session,
        doc: {
          recipient: sellerOrder.seller,
          recipientRole: RECIPIENT_ROLE.SELLER,
          type: NOTIFICATION_TYPE.SELLER_ORDER_STATUS,
          order: sellerOrder.order,
          sellerOrder: sellerOrder._id,
          store: idOf(store) ?? sellerOrder.store,
          data: {
            orderNumber: parent?.number ?? null,
            sellerOrderNumber: sellerOrder.number,
            storeName: await storeNameFor({ store, sellerOrder, session }),
            status,
            reason: reason ?? null,
            actorRole: actorRole ?? 'admin',
            total: sellerOrder.total,
            currency: CURRENCY,
          },
        },
      }),
    ];
  }

  /**
   * A shop closed one of its own orders - cancelled it, or took it back after a
   * return. Nothing else tells the desk, and a marketplace that cannot see a
   * shop cancelling orders cannot run one.
   */
  async function orderEventForAdmins({ sellerOrder, store, status, reason, session }) {
    const parent = await Order.findById(sellerOrder.order)
      .select('number')
      .session(session ?? null);

    return forAdmins({
      session,
      doc: {
        type: NOTIFICATION_TYPE.ORDER_EVENT_ADMIN,
        order: sellerOrder.order,
        sellerOrder: sellerOrder._id,
        store: idOf(store) ?? sellerOrder.store,
        data: {
          orderNumber: parent?.number ?? null,
          sellerOrderNumber: sellerOrder.number,
          storeName: await storeNameFor({ store, sellerOrder, session }),
          status,
          reason: reason ?? null,
          total: sellerOrder.total,
          currency: CURRENCY,
        },
      },
    });
  }

  /* ---------------------------------------------------------------- returns */

  async function returnRequested({ returnRequest, session }) {
    if (!returnRequest?.seller) return [];

    return [
      await write({
        session,
        doc: {
          recipient: returnRequest.seller,
          recipientRole: RECIPIENT_ROLE.SELLER,
          type: NOTIFICATION_TYPE.RETURN_REQUESTED,
          order: idOf(returnRequest.order),
          sellerOrder: idOf(returnRequest.sellerOrder),
          store: idOf(returnRequest.store),
          returnRequest: returnRequest._id,
          data: {
            returnId: String(returnRequest._id),
            orderNumber: returnRequest.order?.number ?? null,
            sellerOrderNumber: returnRequest.sellerOrder?.number ?? null,
            storeName: returnRequest.store?.name ?? null,
            reason: returnRequest.reason ?? null,
            note: returnRequest.note ?? null,
          },
        },
      }),
    ];
  }

  /** The shop answered the buyer. Until now the buyer heard nothing at all. */
  async function returnDecided({
    returnRequest,
    decision,
    note,
    recipientRole = RECIPIENT_ROLE.CUSTOMER,
    session,
  }) {
    const recipient =
      recipientRole === RECIPIENT_ROLE.SELLER ? returnRequest?.seller : returnRequest?.customer;

    if (!recipient) return [];

    return [
      await write({
        session,
        doc: {
          recipient,
          recipientRole,
          type: NOTIFICATION_TYPE.RETURN_DECIDED,
          order: idOf(returnRequest.order),
          sellerOrder: idOf(returnRequest.sellerOrder),
          store: idOf(returnRequest.store),
          returnRequest: returnRequest._id,
          data: {
            returnId: String(returnRequest._id),
            orderNumber: returnRequest.order?.number ?? null,
            sellerOrderNumber: returnRequest.sellerOrder?.number ?? null,
            storeName: returnRequest.store?.name ?? null,
            decision,
            note: note ?? null,
          },
        },
      }),
    ];
  }

  /** A buyer appealed a refusal: only an admin can move it now. */
  async function returnEscalated({ returnRequest, session }) {
    return forAdmins({
      session,
      doc: {
        type: NOTIFICATION_TYPE.RETURN_ESCALATED,
        order: idOf(returnRequest.order),
        sellerOrder: idOf(returnRequest.sellerOrder),
        store: idOf(returnRequest.store),
        returnRequest: returnRequest._id,
        data: {
          returnId: String(returnRequest._id),
          orderNumber: returnRequest.order?.number ?? null,
          sellerOrderNumber: returnRequest.sellerOrder?.number ?? null,
          storeName: returnRequest.store?.name ?? null,
          reason: returnRequest.reason ?? null,
          note: returnRequest.note ?? null,
        },
      },
    });
  }

  /**
   * The shop says it handed the money back. An admin has to see the proof, so
   * the desk is told; nothing is posted to the books until they verify it.
   */
  async function returnRefundRecorded({ returnRequest, amount, session }) {
    return forAdmins({
      session,
      doc: {
        type: NOTIFICATION_TYPE.RETURN_REFUND_RECORDED,
        order: idOf(returnRequest.order),
        sellerOrder: idOf(returnRequest.sellerOrder),
        store: idOf(returnRequest.store),
        returnRequest: returnRequest._id,
        data: {
          returnId: String(returnRequest._id),
          orderNumber: returnRequest.order?.number ?? null,
          sellerOrderNumber: returnRequest.sellerOrder?.number ?? null,
          storeName: returnRequest.store?.name ?? null,
          amount: amount ?? null,
          currency: CURRENCY,
        },
      },
    });
  }

  /** The money went back. The buyer is told, and so is the shop it came from. */
  async function returnRefunded({ returnRequest, amount, session }) {
    const docs = [];
    const data = {
      returnId: String(returnRequest._id),
      orderNumber: returnRequest.order?.number ?? null,
      sellerOrderNumber: returnRequest.sellerOrder?.number ?? null,
      storeName: returnRequest.store?.name ?? null,
      amount: amount ?? null,
      currency: CURRENCY,
    };

    if (returnRequest.customer) {
      docs.push({
        recipient: returnRequest.customer,
        recipientRole: RECIPIENT_ROLE.CUSTOMER,
        type: NOTIFICATION_TYPE.RETURN_REFUNDED,
        order: idOf(returnRequest.order),
        sellerOrder: idOf(returnRequest.sellerOrder),
        store: idOf(returnRequest.store),
        returnRequest: returnRequest._id,
        data,
        email: EMAIL_STATUS.NOT_REQUIRED,
      });
    }

    if (returnRequest.seller) {
      docs.push({
        recipient: returnRequest.seller,
        recipientRole: RECIPIENT_ROLE.SELLER,
        type: NOTIFICATION_TYPE.RETURN_REFUNDED,
        order: idOf(returnRequest.order),
        sellerOrder: idOf(returnRequest.sellerOrder),
        store: idOf(returnRequest.store),
        returnRequest: returnRequest._id,
        data,
        email: EMAIL_STATUS.NOT_REQUIRED,
      });
    }

    return writeMany({ session, docs });
  }

  /* ----------------------------------------------------------- applications */

  /** Somebody wants to sell here, and the decision is the admin's. */
  async function applicationSubmitted({ profile, applicant, session }) {
    return forAdmins({
      session,
      doc: {
        type: NOTIFICATION_TYPE.APPLICATION_SUBMITTED,
        application: profile._id,
        data: {
          applicationId: String(profile._id),
          storeName: profile.storeName ?? null,
          applicantName: applicant?.name ?? profile.user?.name ?? null,
          applicantEmail: applicant?.email ?? profile.user?.email ?? null,
          submittedAt: profile.submittedAt ?? null,
        },
      },
    });
  }

  async function applicationDecided({ profile, decision, note, session }) {
    const recipient = idOf(profile.user) ?? idOf(profile.owner);
    if (!recipient) return [];

    return [
      await write({
        session,
        doc: {
          recipient,
          recipientRole: RECIPIENT_ROLE.SELLER,
          type: NOTIFICATION_TYPE.APPLICATION_DECIDED,
          application: profile._id,
          data: {
            applicationId: String(profile._id),
            storeName: profile.storeName ?? null,
            decision,
            note: note ?? null,
          },
        },
      }),
    ];
  }

  /**
   * The one message a seller must get even if they never open the panel.
   *
   * A payout account is moved by whoever is holding the account, and a stolen
   * session is how it gets moved. This is not a row in the inbox: it is the
   * email that means a change nobody made is found out the same day rather than
   * at the next remittance.
   */
  async function payoutChanged({ email, storeName, masked }) {
    if (!email) return null;

    const copy = payoutChangedCopy({ storeName: storeName ?? 'المتجر', masked: masked ?? '' });

    try {
      await mailer.send({ to: email, subject: copy.subject, text: copy.text, html: copy.html });
      return copy;
    } catch (error) {
      logger.warn({ err: error }, 'the payout change email did not go out');
      return null;
    }
  }

  /* ------------------------------------------------------------------ stock */

  /** A variant sold out: the shop cannot sell it, and the catalogue lost a line. */
  async function stockOut({ product, variant, store, session }) {
    const data = {
      productId: String(product._id),
      productName: product.name ?? null,
      productSlug: product.slug ?? null,
      sku: variant?.sku ?? null,
      storeName: store?.name ?? null,
    };
    const docs = [];

    const owner = idOf(store?.owner);
    if (owner) {
      docs.push({
        recipient: owner,
        recipientRole: RECIPIENT_ROLE.SELLER,
        type: NOTIFICATION_TYPE.STOCK_OUT,
        product: product._id,
        store: idOf(store),
        data,
        email: EMAIL_STATUS.NOT_REQUIRED,
      });
    }

    const written = await writeMany({ session, docs });

    return [
      ...written,
      ...(await forAdmins({
        session,
        doc: { type: NOTIFICATION_TYPE.STOCK_OUT, product: product._id, store: idOf(store), data },
      })),
    ];
  }

  /* ------------------------------------------------------------------- chat */

  /**
   * A message for the other side of a thread.
   *
   * One unread row per conversation, not one per message: a bell that counts
   * every line of a conversation is a bell nobody can clear. The row is written
   * once and left alone until the thread is opened, which is what marks it read.
   */
  async function chatMessage({
    conversation,
    message,
    recipient,
    recipientRole,
    senderName,
    session,
  }) {
    const existing = await Notification.findOne({
      recipient,
      type: NOTIFICATION_TYPE.CHAT_MESSAGE,
      conversation: conversation._id,
      readAt: null,
    }).select('_id');

    if (existing) return [];

    return [
      await write({
        session,
        doc: {
          recipient,
          recipientRole,
          type: NOTIFICATION_TYPE.CHAT_MESSAGE,
          conversation: conversation._id,
          data: {
            conversationId: String(conversation._id),
            senderName: senderName ?? null,
            preview: message?.body ? String(message.body).slice(0, 120) : null,
            kind: message?.kind ?? null,
            at: message?.createdAt ?? new Date(),
          },
        },
      }),
    ];
  }

  /* --------------------------------------------------------------- delivery */

  /**
   * Email delivery for the rows that owe one. A failure is recorded on the row
   * and logged; it never fails the change that already happened, and it never
   * hides the notification the person can still see.
   */
  async function dispatch(rows) {
    const list = (rows ?? []).filter(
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
   * The push: one event per person who has something new, carrying their own
   * unread count read from the rows. A socket that is not open is not a lost
   * notification - the row is committed, and the next connect reads the count.
   */
  async function publish(rows) {
    const list = (rows ?? []).filter(Boolean);
    if (!events?.attached || list.length === 0) return;

    const byRecipient = new Map();
    for (const row of list) {
      const key = String(row.recipient);
      if (!byRecipient.has(key)) byRecipient.set(key, []);
      byRecipient.get(key).push(row);
    }

    for (const [userId, own] of byRecipient) {
      try {
        const unread = await Notification.countDocuments({ recipient: userId, readAt: null });

        events.notify({
          userId,
          notification: serializeNotification(own[own.length - 1]),
          unread,
        });
      } catch (error) {
        logger.warn({ err: error, user: userId }, 'notification push failed');
      }
    }
  }

  /**
   * Everything that happens after the commit, off the request's path.
   *
   * The rows are committed before this runs, so the person already has the
   * notification in the app and the record already has its new state. What is
   * left is a mail server, fast when healthy and able to hang for minutes when
   * it is not, and a socket write that must never delay an answer.
   */
  function dispatchAfterCommit(rows) {
    const list = (rows ?? []).filter(Boolean);
    if (list.length === 0) return;

    dispatch(list).catch((error) => {
      logger.warn({ err: error }, 'notification email dispatch failed');
    });

    publish(list).catch((error) => {
      logger.warn({ err: error }, 'notification push failed');
    });
  }

  /* ------------------------------------------------------------------ reads */

  /** The person's own inbox, newest first, with the unread count beside it. */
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

  /**
   * Opening a thread clears the chat row that stands for it, and the badge with
   * it. Reading a conversation is the only thing that means "I have seen these",
   * so it is the only thing that clears the row.
   */
  async function markConversationRead({ user, conversationId }) {
    const recipient = idOf(user);

    await Notification.updateMany(
      {
        recipient,
        type: NOTIFICATION_TYPE.CHAT_MESSAGE,
        conversation: conversationId,
        readAt: null,
      },
      { $set: { readAt: new Date() } },
    );

    if (!events?.attached) return;

    try {
      const unread = await Notification.countDocuments({ recipient, readAt: null });
      events.notify({ userId: recipient, unread });
    } catch (error) {
      logger.warn({ err: error }, 'notification push failed');
    }
  }

  return {
    orderStatus,
    shipmentStatus,
    newOrder,
    sellerOrderStatus,
    orderEventForAdmins,
    returnRequested,
    returnDecided,
    returnEscalated,
    returnRefunded,
    returnRefundRecorded,
    applicationSubmitted,
    applicationDecided,
    payoutChanged,
    stockOut,
    chatMessage,
    dispatch,
    dispatchAfterCommit,
    publish,
    list,
    unreadCount,
    markRead,
    markAllRead,
    markConversationRead,
  };
}
