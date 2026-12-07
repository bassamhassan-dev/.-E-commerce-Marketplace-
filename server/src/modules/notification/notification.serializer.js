/**
 * The notification as the customer's own inbox shows it: the ids and the facts,
 * never a sentence. The client writes the Arabic copy from `type` and `data`, so
 * the same row reads correctly in either language and nothing is stored twice.
 */
export function serializeNotification(notification) {
  return {
    id: String(notification._id),
    type: notification.type,
    read: Boolean(notification.readAt),
    order: {
      id: String(notification.order),
      number: notification.data?.orderNumber ?? null,
    },
    sellerOrder: {
      id: String(notification.sellerOrder),
      number: notification.data?.sellerOrderNumber ?? null,
    },
    store: {
      id: notification.store ? String(notification.store) : null,
      name: notification.data?.storeName ?? null,
    },
    data: notification.data ?? {},
    createdAt: notification.createdAt,
    readAt: notification.readAt ?? null,
  };
}
