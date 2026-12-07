import { toArabicDigits } from './format';

/**
 * The order states as a buyer reads them. The API sends the state, never the
 * sentence: the wording is the shop's, and it lives here so every screen says
 * the same thing about the same parcel.
 */
const LABELS = {
  pending: 'قيد المراجعة',
  confirmed: 'اتأكد',
  processing: 'بيتجهّز',
  shipped: 'اتشحن',
  delivered: 'اتسلّم',
  cancelled: 'اتلغى',
  delivery_failed: 'التوصيل ما نجحش',
  returned: 'رجع للبائع',
  closed: 'خلص',
};

/** Where a state sits on the way to the buyer, for the badge's colour. */
const TONES = {
  pending: 'quiet',
  confirmed: 'gold',
  processing: 'gold',
  shipped: 'gold',
  delivered: 'link',
  cancelled: 'danger',
  delivery_failed: 'danger',
  returned: 'danger',
  closed: 'quiet',
};

export const PAYMENT_LABELS = {
  not_collected: 'الدفع عند الاستلام',
  partially_collected: 'اتحصّل جزء',
  collected: 'اتحصّل',
  remitted: 'اتحوّل للبائع',
  reconciled: 'اتطابق',
  disputed: 'متنازع عليه',
  reversed: 'اترد',
  adjustment_required: 'محتاج تسوية',
};

/** The buyer may stop an order while the seller has not started preparing it. */
export const CANCELLABLE_STATUSES = ['pending', 'confirmed'];

export function statusLabel(status) {
  return LABELS[status] ?? status ?? '';
}

export function statusTone(status) {
  return TONES[status] ?? 'quiet';
}

export function isCancellable(status) {
  return CANCELLABLE_STATUSES.includes(status);
}

export function paymentLabel(status) {
  return PAYMENT_LABELS[status] ?? '';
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

/** "7 ديسمبر 2026, 3:12 م" — the day something happened, as the buyer reads it. */
export function dateText(value) {
  if (!value) return '';

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';

  return new Intl.DateTimeFormat('ar-EG', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}
