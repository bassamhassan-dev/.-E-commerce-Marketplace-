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
