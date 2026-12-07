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

import { readLanguage } from '../stores/language';
import { money, nameOf, piastresToPounds, toDigits } from './format';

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
    label: { ar: 'مستني تأكيد', en: 'Awaiting confirmation' },
    short: { ar: 'مستني', en: 'Awaiting' },
    tone: 'gold',
    Icon: Hourglass,
    hint: { ar: 'الطلب لسه محتاج حد يقبله', en: 'The order still needs someone to accept it' },
  },
  confirmed: {
    label: { ar: 'اتأكد', en: 'Confirmed' },
    short: { ar: 'اتأكد', en: 'Confirmed' },
    tone: 'tint',
    Icon: CircleCheck,
    hint: { ar: 'البائع قبل الطلب', en: 'The seller accepted the order' },
  },
  processing: {
    label: { ar: 'بيتجهّز', en: 'Being prepared' },
    short: { ar: 'بيتجهّز', en: 'Being prepared' },
    tone: 'tint',
    Icon: PackageOpen,
    hint: { ar: 'اتغلف ومستني شركة الشحن', en: 'Packed and waiting for the carrier' },
  },
  shipped: {
    label: { ar: 'في الطريق', en: 'On the way' },
    short: { ar: 'في الطريق', en: 'On the way' },
    tone: 'ink',
    Icon: Truck,
    hint: { ar: 'مع شركة الشحن', en: 'With the carrier' },
  },
  delivered: {
    label: { ar: 'اتسلّم', en: 'Delivered' },
    short: { ar: 'اتسلّم', en: 'Delivered' },
    tone: 'link',
    Icon: PackageCheck,
    hint: { ar: 'وصل للعميل والكاش اتحصّل', en: 'Reached the customer and the cash was collected' },
  },
  cancelled: {
    label: { ar: 'اتلغى', en: 'Cancelled' },
    short: { ar: 'اتلغى', en: 'Cancelled' },
    tone: 'muted',
    Icon: Ban,
    hint: { ar: 'اتوقف قبل التسليم', en: 'Stopped before delivery' },
  },
  delivery_failed: {
    label: { ar: 'التوصيل فشل', en: 'Delivery failed' },
    short: { ar: 'فشل', en: 'Failed' },
    tone: 'crimson',
    Icon: Undo2,
    hint: { ar: 'رجع مع شركة الشحن', en: 'Came back with the carrier' },
  },
  returned: {
    label: { ar: 'رجع', en: 'Returned' },
    short: { ar: 'رجع', en: 'Returned' },
    tone: 'crimson',
    Icon: RotateCcw,
    hint: { ar: 'العميل رجّع الطلب', en: 'The customer sent the order back' },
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
  not_collected: { label: { ar: 'لسه متحصّلش', en: 'Not collected yet' }, tone: 'muted' },
  collected: { label: { ar: 'الكاش اتحصّل', en: 'Cash collected' }, tone: 'gold' },
  remitted: { label: { ar: 'اتحوّل للبائع', en: 'Sent to the seller' }, tone: 'tint' },
  reconciled: { label: { ar: 'اتطابق', en: 'Matched' }, tone: 'link' },
  disputed: { label: { ar: 'متنازع عليه', en: 'Disputed' }, tone: 'crimson' },
  reversed: { label: { ar: 'اترد', en: 'Reversed' }, tone: 'crimson' },
  adjustment_required: { label: { ar: 'محتاج تعديل', en: 'Needs adjusting' }, tone: 'crimson' },
});

/* The maps keep both languages side by side; these two readers hand a screen the
   one the page is being read in, so every caller keeps saying `meta.label`. */
export function orderStatus(status) {
  const row = ORDER_STATUS[status];
  if (!row) return { label: status, short: status, tone: 'muted', Icon: Hourglass, hint: '' };

  return { ...row, label: nameOf(row.label), short: nameOf(row.short), hint: nameOf(row.hint) };
}

export function paymentStatus(status) {
  const row = PAYMENT_STATUS[status];
  if (!row) return { label: status, tone: 'muted' };

  return { ...row, label: nameOf(row.label) };
}

/** The five steps every normal order walks, in order. */
const TRAIL_STEPS = [
  ['pending', { ar: 'استلمنا الطلب', en: 'We received the order' }],
  ['confirmed', { ar: 'المتجر أكده', en: 'The shop confirmed it' }],
  ['processing', { ar: 'بيتجهّز', en: 'Being prepared' }],
  ['shipped', { ar: 'مع شركة الشحن', en: 'With the carrier' }],
  ['delivered', { ar: 'وصل ليك', en: 'Reached you' }],
];

/* A step's name is read when the trail draws it, not when the module loads. */
export const TRAIL = TRAIL_STEPS.map(([status, label]) => ({
  status,
  get label() {
    return nameOf(label);
  },
}));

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

  return toDigits(date.toLocaleDateString('en-GB'));
}

export function formatDateTime(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';

  return (
    toDigits(date.toLocaleDateString('en-GB')) +
    ' — ' +
    toDigits(
      date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false }),
    )
  );
}

/** "من ٥ دقايق", "امبارح", or the date once it is older than a week. */
/** One sentence in the reader's own language, picked where it is built. */
const pick = (ar, en) => (readLanguage() === 'en' ? en : ar);

export function timeAgo(value) {
  const then = new Date(value).getTime();
  if (!Number.isFinite(then)) return '';

  const minutes = Math.floor((Date.now() - then) / 60000);
  if (minutes < 1) return pick('دلوقتي', 'just now');
  if (minutes < 60) return pick(`من ${toDigits(minutes)} دقيقة`, `${toDigits(minutes)} minutes ago`);

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return pick(`من ${toDigits(hours)} ساعة`, `${toDigits(hours)} hours ago`);

  const days = Math.floor(hours / 24);
  if (days === 1) return pick('امبارح', 'yesterday');
  if (days < 7) return pick(`من ${toDigits(days)} أيام`, `${toDigits(days)} days ago`);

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
  const store = data.storeName || pick('المتجر', 'the shop');
  const number = data.sellerOrderNumber || data.orderNumber || '';

  if (notification.type === 'shipment_status') {
    const shipment = {
      picked_up: {
        title: pick('شركة الشحن استلمت الشحنة', 'The carrier has the parcel'),
        body: pick(
          `شحنة ${isolate(number)} بقت مع شركة الشحن.`,
          `Parcel ${isolate(number)} is with the carrier.`,
        ),
      },
      in_transit: {
        title: pick('شحنتك في الطريق', 'Your parcel is on the way'),
        body: pick(
          `شحنة ${isolate(number)} اتحركت وفي الطريق ليك.`,
          `Parcel ${isolate(number)} has moved and is on its way to you.`,
        ),
      },
      out_for_delivery: {
        title: pick('الشحنة مع المندوب', 'The parcel is with the courier'),
        body: pick(
          `شحنة ${isolate(number)} خرجت للتسليم النهارده.`,
          `Parcel ${isolate(number)} went out for delivery today.`,
        ),
      },
      delivered: {
        title: pick('الشحنة وصلت', 'The parcel arrived'),
        body: pick(
          `شركة الشحن بتقول إن شحنة ${isolate(number)} وصلت.`,
          `The carrier says parcel ${isolate(number)} has arrived.`,
        ),
      },
      delivery_failed: {
        title: pick('محاولة تسليم ما نجحتش', 'A delivery attempt did not work'),
        body: pick(
          `شركة الشحن ما قدرتش تسلّم شحنة ${isolate(number)}. هيتواصلوا معاك تاني.`,
          `The carrier could not deliver parcel ${isolate(number)}. They will contact you again.`,
        ),
      },
      returned_to_sender: {
        title: pick('الشحنة رجعت للمتجر', 'The parcel went back to the shop'),
        body: pick(
          `شحنة ${isolate(number)} رجعت للمتجر ${store}.`,
          `Parcel ${isolate(number)} went back to ${store}.`,
        ),
      },
    };

    return (
      shipment[data.status] ?? {
        title: pick('تحديث على شحنتك', 'An update on your parcel'),
        body: pick(
          `في تحديث على شحنة ${isolate(number)}.`,
          `There is an update on parcel ${isolate(number)}.`,
        ),
      }
    );
  }

  const order = {
    pending: {
      title: pick('وصلنا طلبك', 'We have your order'),
      body: pick(
        `استلمنا طلب ${isolate(number)} من ${store}، ومستنيين تأكيد المتجر.`,
        `We received order ${isolate(number)} from ${store}, and we are waiting for the shop to confirm.`,
      ),
    },
    confirmed: {
      title: pick('المتجر أكد طلبك', 'The shop confirmed your order'),
      body: pick(
        `أكد ${store} طلب ${isolate(number)}، وهيبدأ يجهّزه.`,
        `${store} confirmed order ${isolate(number)}, and will start preparing it.`,
      ),
    },
    processing: {
      title: pick('طلبك بيتجهّز', 'Your order is being prepared'),
      body: pick(
        `${store} بدأ يجهّز طلب ${isolate(number)}.`,
        `${store} started preparing order ${isolate(number)}.`,
      ),
    },
    shipped: {
      title: pick('طلبك في الطريق', 'Your order is on the way'),
      body: pick(
        `${store} سلّم طلب ${isolate(number)} لشركة الشحن.` +
          (data.trackingNumber ? ` رقم التتبع ${isolate(data.trackingNumber)}.` : ''),
        `${store} handed order ${isolate(number)} to the carrier.` +
          (data.trackingNumber ? ` Tracking number ${isolate(data.trackingNumber)}.` : ''),
      ),
    },
    delivered: {
      title: pick('طلبك وصل', 'Your order arrived'),
      body: pick(
        `تم تسليم طلب ${isolate(number)}. نتمنى يكون عجبك، ويسعدنا تقييمك.`,
        `Order ${isolate(number)} was delivered. We hope you like it, and we would like your review.`,
      ),
    },
    cancelled: {
      title: pick('طلبك اتلغى', 'Your order was cancelled'),
      body: pick(
        `اتلغى طلب ${isolate(number)}${data.reason ? `: ${data.reason}` : '.'}`,
        `Order ${isolate(number)} was cancelled${data.reason ? `: ${data.reason}` : '.'}`,
      ),
    },
    delivery_failed: {
      title: pick('محاولة التسليم ما نجحتش', 'The delivery attempt did not work'),
      body: pick(
        `شركة الشحن ما قدرتش تسلّم طلب ${isolate(number)}. هيتواصلوا معاك تاني.`,
        `The carrier could not deliver order ${isolate(number)}. They will contact you again.`,
      ),
    },
    returned: {
      title: pick('الطلب رجع للمتجر', 'The order went back to the shop'),
      body: pick(
        `رجع طلب ${isolate(number)} للمتجر ${store}.`,
        `Order ${isolate(number)} went back to ${store}.`,
      ),
    },
  };

  return (
    order[data.status] ?? {
      title: pick('تحديث على طلبك', 'An update on your order'),
      body: pick(
        `في تحديث على طلب ${isolate(number)}.`,
        `There is an update on order ${isolate(number)}.`,
      ),
    }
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
  if (!days || days.minDays == null || days.maxDays == null)
    return pick('المدة لسه متحددتش من المتجر', 'The shop has not set a time yet');

  const min = toDigits(days.minDays);
  const max = toDigits(days.maxDays);

  if (days.minDays === days.maxDays)
    return pick('التوصيل خلال ' + min + ' يوم', 'Delivery within ' + min + ' day');
  return pick('التوصيل من ' + min + ' لـ ' + max + ' أيام', 'Delivery in ' + min + ' to ' + max + ' days');
}
