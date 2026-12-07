import { toArabicDigits } from './format';

/**
 * The free-delivery threshold.
 *
 * One named place on purpose. The rule is moving into the server, and until the
 * API exposes it this constant is the only copy of the number in the client:
 * when the API lands, this becomes the fallback and the value is read from the
 * payload. Nothing else in the client may spell the number out.
 */
export const FREE_SHIPPING_THRESHOLD = 1000;

/** The threshold as the copy writes it: ١٠٠٠. */
export const FREE_SHIPPING_ARABIC = toArabicDigits(FREE_SHIPPING_THRESHOLD);

/** 'مجاني للطلبات فوق ١٠٠٠ ج.م' */
export function freeShippingNote() {
  return 'مجاني للطلبات فوق ' + FREE_SHIPPING_ARABIC + ' ج.م';
}
