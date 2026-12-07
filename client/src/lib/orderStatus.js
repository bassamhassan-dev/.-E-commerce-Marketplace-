import { piastresToPounds, money, toArabicDigits } from './format';

/**
 * The Arabic copy of every order state, and the order the states happen in.
 *
 * The server sends the code, never a sentence: `pending`, `confirmed`,
 * `shipped`. The words live here, once, so the badge, the timeline and the
 * notification all say the same thing about the same order.
 */
export const ORDER_STATUS = {
  pending: { label: 'بانتظار تأكيد المتجر', short: 'اتعمل', tone: 'gold', step: 1 },
  confirmed: { label: 'المتجر أكد الطلب', short: 'اتأكد', tone: 'link', step: 2 },
  processing: { label: 'بيتجهّز', short: 'بيتجهّز', tone: 'link', step: 3 },
  shipped: { label: 'في الطريق', short: 'اتشحن', tone: 'link', step: 4 },
  delivered: { label: 'اتسلّم', short: 'اتسلّم', tone: 'done', step: 5 },
  cancelled: { label: 'اتلغى', short: 'اتلغى', tone: 'danger', step: 0 },
  delivery_failed: { label: 'محاولة التسليم ما نجحتش', short: 'التسليم فشل', tone: 'danger', step: 4 },
  returned: { label: 'رجع للمتجر', short: 'رجع', tone: 'muted', step: 5 },
  closed: { label: 'مقفول', short: 'مقفول', tone: 'muted', step: 5 },
};

/** The five steps every normal order walks, in order. */
export const TRAIL = [
  { status: 'pending', label: 'استلمنا الطلب' },
  { status: 'confirmed', label: 'المتجر أكده' },
  { status: 'processing', label: 'بيتجهّز' },
  { status: 'shipped', label: 'مع شركة الشحن' },
  { status: 'delivered', label: 'وصل ليك' },
];

export function statusInfo(status) {
  return ORDER_STATUS[status] ?? { label: status ?? '', short: status ?? '', tone: 'muted', step: 0 };
}

/** A money object from the API, as the design shows money. */
export function orderMoney(value) {
  return money(piastresToPounds(value && value.amount));
}

/** "٠٧/١٢/٢٠٢٦" from an ISO timestamp. */
export function formatDate(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';

  return toArabicDigits(date.toLocaleDateString('en-GB'));
}

export function formatDateTime(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';

  return (
    toArabicDigits(date.toLocaleDateString('en-GB')) +
    ' — ' +
    toArabicDigits(
      date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false }),
    )
  );
}

/** "من ٥ دقايق", "امبارح", or the date once it is older than a week. */
export function timeAgo(value) {
  const then = new Date(value).getTime();
  if (!Number.isFinite(then)) return '';

  const minutes = Math.floor((Date.now() - then) / 60000);
  if (minutes < 1) return 'دلوقتي';
  if (minutes < 60) return `من ${toArabicDigits(minutes)} دقيقة`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `من ${toArabicDigits(hours)} ساعة`;

  const days = Math.floor(hours / 24);
  if (days === 1) return 'امبارح';
  if (days < 7) return `من ${toArabicDigits(days)} أيام`;

  return formatDate(value);
}

/**
 * One notification, in words. The server keeps the facts structured so this is
 * the only place the sentence exists - the same reason error codes are turned
 * into copy in the client rather than in the API.
 */
export function notificationCopy(notification) {
  const data = notification.data ?? {};
  const store = data.storeName || 'المتجر';
  const number = data.sellerOrderNumber || data.orderNumber || '';

  if (notification.type === 'shipment_status') {
    const shipment = {
      picked_up: {
        title: 'شركة الشحن استلمت الشحنة',
        body: `شحنة ${number} بقت مع ${data.shippingCompany || 'شركة الشحن'}.`,
      },
      in_transit: {
        title: 'شحنتك في الطريق',
        body: `شحنة ${number} اتحركت وفي الطريق ليك.`,
      },
      out_for_delivery: {
        title: 'الشحنة مع المندوب',
        body: `شحنة ${number} خرجت للتسليم النهارده.`,
      },
      delivered: {
        title: 'الشحنة وصلت',
        body: `شركة الشحن بتقول إن شحنة ${number} وصلت.`,
      },
      delivery_failed: {
        title: 'محاولة تسليم ما نجحتش',
        body: `شركة الشحن ما قدرتش تسلّم شحنة ${number}. هيتواصلوا معاك تاني.`,
      },
      returned_to_sender: {
        title: 'الشحنة رجعت للمتجر',
        body: `شحنة ${number} رجعت لـ${store}.`,
      },
    };

    return shipment[data.status] ?? { title: 'تحديث على شحنتك', body: `في تحديث على شحنة ${number}.` };
  }

  const order = {
    pending: {
      title: 'وصلنا طلبك',
      body: `استلمنا طلب ${number} من ${store}، ومستنيين تأكيد المتجر.`,
    },
    confirmed: {
      title: 'المتجر أكد طلبك',
      body: `أكد ${store} طلب ${number}، وجاي يجهّزه.`,
    },
    processing: {
      title: 'طلبك بيتجهّز',
      body: `${store} بدأ يجهّز طلب ${number}.`,
    },
    shipped: {
      title: 'طلبك في الطريق',
      body:
        `${store} سلّم طلب ${number} لـ${data.shippingCompany || 'شركة الشحن'}.` +
        (data.trackingNumber ? ` رقم التتبع ${data.trackingNumber}.` : ''),
    },
    delivered: {
      title: 'طلبك وصل',
      body: `تم تسليم طلب ${number}. نتمنى يكون عجبك، ويسعدنا تقييمك.`,
    },
    cancelled: {
      title: 'طلبك اتلغى',
      body: `اتلغى طلب ${number}${data.reason ? `: ${data.reason}` : '.'}`,
    },
    delivery_failed: {
      title: 'محاولة التسليم ما نجحتش',
      body: `شركة الشحن ما قدرتش تسلّم طلب ${number}. هيتواصلوا معاك تاني.`,
    },
    returned: {
      title: 'الطلب رجع للمتجر',
      body: `رجع طلب ${number} لـ${store}.`,
    },
  };

  return order[data.status] ?? { title: 'تحديث على طلبك', body: `في تحديث على طلب ${number}.` };
}
