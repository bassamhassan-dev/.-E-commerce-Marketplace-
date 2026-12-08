function ref(id, extra = {}) {
  return id ? { id: String(id), ...extra } : null;
}

/**
 * The notification as the person's own inbox shows it: the ids and the facts,
 * never a sentence. The client writes the Arabic copy from `type` and `data`, so
 * the same row reads correctly in either language and nothing is stored twice.
 *
 * Every record the row is about comes back as an id, which is what lets a click
 * land on the exact one instead of the nearest list.
 */
export function serializeNotification(notification) {
  const data = notification.data ?? {};

  return {
    id: String(notification._id),
    type: notification.type,
    role: notification.recipientRole ?? null,
    read: Boolean(notification.readAt),
    order: ref(notification.order, { number: data.orderNumber ?? null }),
    sellerOrder: ref(notification.sellerOrder, { number: data.sellerOrderNumber ?? null }),
    store: {
      id: notification.store ? String(notification.store) : null,
      name: data.storeName ?? null,
    },
    returnRequest: ref(notification.returnRequest, { number: data.returnNumber ?? null }),
    conversation: ref(notification.conversation),
    application: ref(notification.application),
    product: ref(notification.product, { slug: data.productSlug ?? null }),
    data,
    createdAt: notification.createdAt,
    readAt: notification.readAt ?? null,
  };
}
