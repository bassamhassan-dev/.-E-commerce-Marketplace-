import {
  Ban,
  CircleCheck,
  Hourglass,
  PackageCheck,
  PackageOpen,
  RotateCcw,
  Truck,
  Undo2,
} from 'lucide-react';

import { money, piastresToPounds, toArabicDigits } from './format';

/**
 * One vocabulary for orders and money, shared by every panel screen.
 *
 * The server speaks in codes (`shipped`, `collected`); people read words and
 * pictures. Every screen that shows an order reads its label, its icon and its
 * colour from here, so the dashboard, the order desk and the seller's list can
 * never call the same state by two different names.
 *
 * `flow` is the order the states happen in, which is also the order a pipeline
 * reads in: a dashboard that sorts alphabetically puts "cancelled" before
 * "pending" and stops telling a story.
 */
export const ORDER_STATUS = Object.freeze({
  pending: {
    label: 'مستني تأكيد',
    short: 'مستني',
    tone: 'gold',
    Icon: Hourglass,
    hint: 'الطلب لسه محتاج حد يقبله',
  },
  confirmed: {
    label: 'اتأكد',
    short: 'اتأكد',
    tone: 'tint',
    Icon: CircleCheck,
    hint: 'البائع قبل الطلب',
  },
  processing: {
    label: 'بيتجهّز',
    short: 'بيتجهّز',
    tone: 'tint',
    Icon: PackageOpen,
    hint: 'اتغلف ومستني شركة الشحن',
  },
  shipped: {
    label: 'في الطريق',
    short: 'في الطريق',
    tone: 'ink',
    Icon: Truck,
    hint: 'مع شركة الشحن',
  },
  delivered: {
    label: 'اتسلّم',
    short: 'اتسلّم',
    tone: 'link',
    Icon: PackageCheck,
    hint: 'وصل للعميل والكاش اتحصّل',
  },
  cancelled: {
    label: 'اتلغى',
    short: 'اتلغى',
    tone: 'muted',
    Icon: Ban,
    hint: 'اتوقف قبل التسليم',
  },
  delivery_failed: {
    label: 'التوصيل فشل',
    short: 'فشل',
    tone: 'crimson',
    Icon: Undo2,
    hint: 'رجع مع شركة الشحن',
  },
  returned: {
    label: 'رجع',
    short: 'رجع',
    tone: 'crimson',
    Icon: RotateCcw,
    hint: 'العميل رجّع الطلب',
  },
});

/** The order the states happen in: what a pipeline should read left to right. */
export const ORDER_FLOW = Object.freeze([
  'pending',
  'confirmed',
  'processing',
  'shipped',
  'delivered',
]);

/** The states that are not on the happy path, shown after it and quieter. */
export const ORDER_OFF_FLOW = Object.freeze(['cancelled', 'delivery_failed', 'returned']);

export const PAYMENT_STATUS = Object.freeze({
  not_collected: { label: 'لسه متحصّلش', tone: 'muted' },
  collected: { label: 'الكاش اتحصّل', tone: 'gold' },
  remitted: { label: 'اتحوّل للبائع', tone: 'tint' },
  reconciled: { label: 'اتطابق', tone: 'link' },
  disputed: { label: 'متنازع عليه', tone: 'crimson' },
  reversed: { label: 'اترد', tone: 'crimson' },
  adjustment_required: { label: 'محتاج تعديل', tone: 'crimson' },
});

export function orderStatus(status) {
  return (
    ORDER_STATUS[status] ?? {
      label: status,
      short: status,
      tone: 'muted',
      Icon: Hourglass,
      hint: '',
    }
  );
}

export function paymentStatus(status) {
  return PAYMENT_STATUS[status] ?? { label: status, tone: 'muted' };
}

/** The five steps every normal order walks, in order. */
export const TRAIL = [
  { status: 'pending', label: 'استلمنا الطلب' },
  { status: 'confirmed', label: 'المتجر أكده' },
  { status: 'processing', label: 'بيتجهّز' },
  { status: 'shipped', label: 'مع شركة الشحن' },
  { status: 'delivered', label: 'وصل ليك' },
];

const STEP_OF = new Map(ORDER_FLOW.map((status, index) => [status, index + 1]));

/**
 * The panel vocabulary plus the step number the buyer's trail counts with, so
 * one state has one name and one position on both sides of the app.
 */
export function statusInfo(status) {
  return { ...orderStatus(status), step: STEP_OF.get(status) ?? 0 };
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
const isolate = (value) =>
  value === null || value === undefined || value === '' ? '' : `\u2066${value}\u2069`;

export function notificationCopy(notification) {
  const data = notification.data ?? {};
  const store = data.storeName || 'المتجر';
  const number = data.sellerOrderNumber || data.orderNumber || '';

  if (notification.type === 'shipment_status') {
    const shipment = {
      picked_up: {
        title: 'شركة الشحن استلمت الشحنة',
        body: `شحنة ${isolate(number)} بقت مع شركة الشحن.`,
      },
      in_transit: {
        title: 'شحنتك في الطريق',
        body: `شحنة ${isolate(number)} اتحركت وفي الطريق ليك.`,
      },
      out_for_delivery: {
        title: 'الشحنة مع المندوب',
        body: `شحنة ${isolate(number)} خرجت للتسليم النهارده.`,
      },
      delivered: {
        title: 'الشحنة وصلت',
        body: `شركة الشحن بتقول إن شحنة ${isolate(number)} وصلت.`,
      },
      delivery_failed: {
        title: 'محاولة تسليم ما نجحتش',
        body: `شركة الشحن ما قدرتش تسلّم شحنة ${isolate(number)}. هيتواصلوا معاك تاني.`,
      },
      returned_to_sender: {
        title: 'الشحنة رجعت للمتجر',
        body: `شحنة ${isolate(number)} رجعت للمتجر ${store}.`,
      },
    };

    return (
      shipment[data.status] ?? {
        title: 'تحديث على شحنتك',
        body: `في تحديث على شحنة ${isolate(number)}.`,
      }
    );
  }

  const order = {
    pending: {
      title: 'وصلنا طلبك',
      body: `استلمنا طلب ${isolate(number)} من ${store}، ومستنيين تأكيد المتجر.`,
    },
    confirmed: {
      title: 'المتجر أكد طلبك',
      body: `أكد ${store} طلب ${isolate(number)}، وهيبدأ يجهّزه.`,
    },
    processing: {
      title: 'طلبك بيتجهّز',
      body: `${store} بدأ يجهّز طلب ${isolate(number)}.`,
    },
    shipped: {
      title: 'طلبك في الطريق',
      body:
        `${store} سلّم طلب ${isolate(number)} لشركة الشحن.` +
        (data.trackingNumber ? ` رقم التتبع ${isolate(data.trackingNumber)}.` : ''),
    },
    delivered: {
      title: 'طلبك وصل',
      body: `تم تسليم طلب ${isolate(number)}. نتمنى يكون عجبك، ويسعدنا تقييمك.`,
    },
    cancelled: {
      title: 'طلبك اتلغى',
      body: `اتلغى طلب ${isolate(number)}${data.reason ? `: ${data.reason}` : '.'}`,
    },
    delivery_failed: {
      title: 'محاولة التسليم ما نجحتش',
      body: `شركة الشحن ما قدرتش تسلّم طلب ${isolate(number)}. هيتواصلوا معاك تاني.`,
    },
    returned: {
      title: 'الطلب رجع للمتجر',
      body: `رجع طلب ${isolate(number)} للمتجر ${store}.`,
    },
  };

  return (
    order[data.status] ?? { title: 'تحديث على طلبك', body: `في تحديث على طلب ${isolate(number)}.` }
  );
}

/** The buyer may stop an order while the store has not started preparing it. */
export const CANCELLABLE_STATUSES = Object.freeze(['pending', 'confirmed']);

export function isCancellable(status) {
  return CANCELLABLE_STATUSES.includes(status);
}

/**
 * What the store promised about the wait, in the buyer's own words. A store
 * that has not said gets "not set yet", never an invented date.
 */
export function deliveryText(days) {
  if (!days || days.minDays == null || days.maxDays == null) return 'المدة لسه متحددتش من المتجر';

  const min = toArabicDigits(days.minDays);
  const max = toArabicDigits(days.maxDays);

  if (days.minDays === days.maxDays) return 'التوصيل خلال ' + min + ' يوم';
  return 'التوصيل من ' + min + ' لـ ' + max + ' أيام';
}
