import { readLanguage } from '../stores/language';
import { moneyFromMinor, toDigits } from './format';
import { notificationCopy as buyerCopy } from './orderStatus';

/**
 * What a notification says, and where a click on it lands.
 *
 * One table carries every audience, and the server sends a code plus the facts,
 * never a sentence: the words are here, so the bell and the rail can read in the
 * same voice, and so a row written by the seller's screen and one written by the
 * admin's desk are the same row to the person who has to act on it.
 *
 * The buyer's own copy lives in `orderStatus.js` beside the order vocabulary it
 * uses; everything the shop and the desk hear is written here.
 */

const pick = (ar, en) => (readLanguage() === 'en' ? en : ar);

/* A number or a name inside Arabic text is isolated so it does not drag the
   surrounding line's direction with it. */
const isolate = (value) =>
  value === null || value === undefined || value === '' ? '' : `\u2066${value}\u2069`;

const total = (data) => (data.total ? ` ${moneyFromMinor(data.total)}` : '');

export function notificationCopy(notification) {
  const data = notification.data ?? {};
  const type = notification.type;
  const role = notification.role;

  if (type === 'order_status' || type === 'shipment_status') return buyerCopy(notification);

  if (type === 'new_order') {
    return {
      title: pick('طلب جديد وصل', 'A new order arrived'),
      body: pick(
        `طلب ${isolate(data.sellerOrderNumber)} من ${isolate(data.customerName) || 'عميل'} بقيمة${total(
          data,
        )}. محتاج تأكيدك.`,
        `Order ${isolate(data.sellerOrderNumber)} from ${isolate(data.customerName) || 'a customer'} for${total(
          data,
        )}. It needs your confirmation.`,
      ),
    };
  }

  if (type === 'seller_order_status') {
    const moved = {
      confirmed: pick('الأدمن أكد الطلب', 'The desk confirmed the order'),
      processing: pick('الأدمن بدأ التجهيز', 'The desk started preparing it'),
      shipped: pick('الأدمن سجّل الشحن', 'The desk marked it shipped'),
      delivered: pick('الأدمن سجّل التسليم', 'The desk marked it delivered'),
      cancelled: pick('الأدمن لغى الطلب', 'The desk cancelled the order'),
      delivery_failed: pick('محاولة التسليم ما نجحتش', 'A delivery attempt failed'),
      returned: pick('الطلب رجع', 'The order came back'),
    };
    const title = moved[data.status] ?? pick('تحديث على طلب', 'An order was updated');

    return {
      title,
      body: pick(
        `طلب ${isolate(data.sellerOrderNumber)} بقى ${isolate(data.status)}${data.reason ? `: ${data.reason}` : '.'}`,
        `Order ${isolate(data.sellerOrderNumber)} is now ${isolate(data.status)}${data.reason ? `: ${data.reason}` : '.'}`,
      ),
    };
  }

  if (type === 'order_event_admin') {
    const closed = {
      cancelled: pick('متجر لغى طلب', 'A shop cancelled an order'),
      returned: pick('متجر استلم رجوع طلب', 'A shop recorded a return'),
    };

    return {
      title: closed[data.status] ?? pick('حدث على طلب', 'An order event'),
      body: pick(
        `${isolate(data.storeName)} — طلب ${isolate(data.sellerOrderNumber)}${data.reason ? `: ${data.reason}` : '.'}`,
        `${isolate(data.storeName)} — order ${isolate(data.sellerOrderNumber)}${data.reason ? `: ${data.reason}` : '.'}`,
      ),
    };
  }

  if (type === 'return_requested') {
    return {
      title: pick('طلب إرجاع جديد', 'A new return request'),
      body: pick(
        `العميل طلب إرجاع طلب ${isolate(data.sellerOrderNumber)}${data.reason ? `: ${data.reason}` : '.'} محتاج قرارك.`,
        `The buyer asked to return order ${isolate(data.sellerOrderNumber)}${data.reason ? `: ${data.reason}` : '.'} It needs your decision.`,
      ),
    };
  }

  if (type === 'return_decided') {
    const approved = data.decision === 'approved';

    return {
      title: approved
        ? pick('المتجر قبل الإرجاع', 'The shop approved the return')
        : pick('المتجر رفض الإرجاع', 'The shop rejected the return'),
      body: approved
        ? pick(
            `قبل ${isolate(data.storeName)} إرجاع طلب ${isolate(data.sellerOrderNumber)}.`,
            `${isolate(data.storeName)} approved the return of order ${isolate(data.sellerOrderNumber)}.`,
          )
        : pick(
            `رفض ${isolate(data.storeName)} إرجاع طلب ${isolate(data.sellerOrderNumber)}${data.note ? `: ${data.note}` : '.'} تقدر تصعّد للأدمن.`,
            `${isolate(data.storeName)} rejected the return of order ${isolate(data.sellerOrderNumber)}${data.note ? `: ${data.note}` : '.'} You can escalate it to the desk.`,
          ),
    };
  }

  if (type === 'return_escalated') {
    return {
      title: pick('إرجاع اتصعّد للأدمن', 'A return was escalated'),
      body: pick(
        `عميل صعّد إرجاع طلب ${isolate(data.sellerOrderNumber)} من ${isolate(data.storeName)} بعد رفض المتجر.`,
        `A buyer escalated the return of order ${isolate(data.sellerOrderNumber)} from ${isolate(data.storeName)} after the shop rejected it.`,
      ),
    };
  }

  if (type === 'return_refund_recorded' || type === 'return_refunded') {
    return {
      title:
        type === 'return_refunded'
          ? pick('الفلوس رجعتلك', 'Your refund was recorded')
          : pick('تم تسجيل الاسترداد', 'A refund was recorded'),
      body: pick(
        `طلب ${isolate(data.sellerOrderNumber)}: اترد${data.amount ? ` ${moneyFromMinor(data.amount)}` : ' المبلغ'}.`,
        `Order ${isolate(data.sellerOrderNumber)}: ${data.amount ? `${moneyFromMinor(data.amount)} ` : 'the amount '}was refunded.`,
      ),
    };
  }

  if (type === 'application_submitted') {
    return {
      title: pick('طلب انضمام متجر جديد', 'A new shop application'),
      body: pick(
        `${isolate(data.storeName)} قدّم طلب فتح متجر. محتاج مراجعتك.`,
        `${isolate(data.storeName)} applied to open a store. It needs your review.`,
      ),
    };
  }

  if (type === 'application_decided') {
    const approved = data.decision === 'approved';

    return {
      title: approved
        ? pick('متجرك اتقبل', 'Your shop was approved')
        : pick('طلب المتجر محتاج تعديل', 'Your shop application needs work'),
      body: approved
        ? pick(
            `اتقبل متجر ${isolate(data.storeName)}. تقدر تبدأ تنشر منتجاتك.`,
            `${isolate(data.storeName)} was approved. You can start publishing products.`,
          )
        : pick(
            `مراجعة ${isolate(data.storeName)}${data.note ? `: ${data.note}` : ' محتاجة تعديل.'}`,
            `The review of ${isolate(data.storeName)}${data.note ? `: ${data.note}` : ' needs a change.'}`,
          ),
    };
  }

  if (type === 'stock_out') {
    return {
      title: pick('منتج خلص من المخزن', 'A product ran out of stock'),
      body:
        role === 'admin'
          ? pick(
              `${isolate(data.storeName)} — ${isolate(data.productName)} خلص من المخزن.`,
              `${isolate(data.storeName)} — ${isolate(data.productName)} is out of stock.`,
            )
          : pick(
              `${isolate(data.productName)} خلص من المخزن، والطلبات مش هتقدر تكمّل.`,
              `${isolate(data.productName)} is out of stock, so orders cannot go through.`,
            ),
    };
  }

  if (type === 'chat_message') {
    return {
      title: pick('رسالة جديدة', 'A new message'),
      body: pick(
        `${isolate(data.fromName) || 'حد'} بعتلك رسالة${data.preview ? `: ${data.preview}` : '.'}`,
        `${isolate(data.fromName) || 'Someone'} sent you a message${data.preview ? `: ${data.preview}` : '.'}`,
      ),
    };
  }

  return {
    title: pick('في تحديث جديد', 'Something new'),
    body: pick('عندك تحديث في حسابك.', 'You have an update on your account.'),
  };
}

/**
 * Where a click on this row goes, or null when it has no record to land on.
 *
 * The path is built from the row's own references, so the screen opens the
 * order, the return or the product this row is about rather than a list the
 * person then has to search.
 */
export function notificationPath(notification) {
  const refs = notification ?? {};
  const type = refs.type;
  const role = refs.role;

  if (type === 'order_status' || type === 'shipment_status') {
    return refs.order?.id ? `/orders/${refs.order.id}` : null;
  }

  if (type === 'new_order' || type === 'seller_order_status') {
    return refs.sellerOrder?.id ? `/seller/orders/${refs.sellerOrder.id}` : null;
  }

  if (type === 'order_event_admin') {
    return refs.sellerOrder?.id ? `/admin/orders/${refs.sellerOrder.id}` : null;
  }

  if (type === 'return_requested') {
    return refs.returnRequest?.id ? `/seller/returns/${refs.returnRequest.id}` : null;
  }

  if (type === 'return_escalated') {
    return refs.returnRequest?.id ? `/admin/returns/${refs.returnRequest.id}` : null;
  }

  if (
    type === 'return_decided' ||
    type === 'return_refunded' ||
    type === 'return_refund_recorded'
  ) {
    if (role === 'seller') {
      return refs.returnRequest?.id ? `/seller/returns/${refs.returnRequest.id}` : null;
    }

    return refs.returnRequest?.id ? `/returns/${refs.returnRequest.id}` : '/orders';
  }

  if (type === 'application_submitted') {
    return refs.application?.id
      ? `/admin/applications/${refs.application.id}`
      : '/admin/applications';
  }

  if (type === 'application_decided') {
    return '/seller';
  }

  if (type === 'stock_out') {
    if (role === 'admin') {
      return refs.product?.id ? `/admin/products/${refs.product.id}` : '/admin/products';
    }

    return refs.product?.id ? `/seller/products/${refs.product.id}` : '/seller/products';
  }

  if (type === 'chat_message') {
    if (!refs.conversation?.id) return null;

    return role === 'customer'
      ? `/messages/${refs.conversation.id}`
      : role === 'admin'
        ? `/admin/messages/${refs.conversation.id}`
        : `/seller/messages/${refs.conversation.id}`;
  }

  return null;
}

/** A row with no destination is still worth reading; it just is not a button. */
export function isClickable(notification) {
  return Boolean(notificationPath(notification));
}

/** Small helper so screens do not repeat the number formatting for a count. */
export function countText(value) {
  return toDigits(Number(value || 0));
}
