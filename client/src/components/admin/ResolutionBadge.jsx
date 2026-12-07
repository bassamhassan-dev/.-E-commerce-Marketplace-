import { toArabicDigits } from '../../lib/format';
import { Badge } from '../ui/badge';

const REASONS = {
  no_products:
    'مفيش منتجات منشورة مطابقة للشروط دي. جرّب تقلّل أقل خصم، أو تشيل شرط المتجر، أو توسّع القسم.',
  empty_scope:
    'القسم أو المتجر اللي في القاعدة لسه مفيش فيه منتجات منشورة. المشكلة مش في القاعدة، المكان نفسه لسه فاضي.',
  unknown_scope: 'القسم أو المتجر اللي في القاعدة مش موجود. راجع الـ slug اللي كتبته.',
  too_few_products: 'القاعدة بترجع منتج واحد بس، والرف محتاج اتنين على الأقل.',
  inactive: 'الرف مقفول، فمش بيظهر على المتجر حتى لو فيه منتجات.',
  out_of_window: 'الرف بره المدة، فمش بيظهر في التوقيت ده.',
};

const PROMO_NOTES = {
  missing: 'الكارت المرتبط بالرف مش موجود، فالرف هيظهر من غير كارت.',
  not_live: 'الكارت المرتبط بالرف مش شغّال دلوقتي، فالرف هيظهر من غير كارت.',
};

/**
 * Whether a shelf actually shows anything, and why not.
 *
 * This is the one thing on the screen that cannot be inferred from the row: a
 * shelf that resolves to nothing is dropped by the storefront without a word, so
 * without this the admin sees a saved shelf and a storefront that ignores it.
 */
export function ResolutionBadge({ resolution, verbose = false }) {
  if (!resolution) return null;

  if (resolution.renders) {
    return (
      <div>
        <Badge kind="gold" size="md">
          بيظهر · {toArabicDigits(resolution.products)} منتجات
        </Badge>
        {verbose && resolution.promo ? (
          <p className="mt-1.5 text-[11.5px] text-muted">
            {resolution.promo === 'live'
              ? 'والكارت المرتبط بيه شغّال.'
              : PROMO_NOTES[resolution.promo]}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div>
      <Badge kind="crimson" size="md">
        مش بيظهر
      </Badge>
      {verbose ? (
        <p className="mt-1.5 text-[11.5px] font-bold text-danger">{REASONS[resolution.reason]}</p>
      ) : null}
    </div>
  );
}
