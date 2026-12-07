import { useCopy } from '../../lib/copy';
import { formatCount } from '../../lib/format';
import { Badge } from '../ui/badge';

const REASONS = {
  no_products: 'bo.ad.res.noProducts',
  empty_scope: 'bo.ad.res.emptyScope',
  unknown_scope: 'bo.ad.res.unknownScope',
  too_few_products: 'bo.ad.res.tooFew',
  inactive: 'bo.ad.res.inactive',
  out_of_window: 'bo.ad.res.outOfWindow',
};

const PROMO_NOTES = {
  missing: 'bo.ad.res.missing',
  not_live: 'bo.ad.res.notLive',
};

/**
 * Whether a shelf actually shows anything, and why not.
 *
 * This is the one thing on the screen that cannot be inferred from the row: a
 * shelf that resolves to nothing is dropped by the storefront without a word, so
 * without this the admin sees a saved shelf and a storefront that ignores it.
 */
export function ResolutionBadge({ resolution, verbose = false }) {
  const t = useCopy();

  if (!resolution) return null;

  if (resolution.renders) {
    return (
      <div>
        <Badge kind="gold" size="md">
          {t('bo.ad.res.renders', { n: formatCount(resolution.products) })}
        </Badge>
        {verbose && resolution.promo ? (
          <p className="mt-1.5 text-[11.5px] text-muted">
            {resolution.promo === 'live'
              ? t('bo.ad.res.live')
              : t(PROMO_NOTES[resolution.promo] ?? 'bo.ad.res.notLive')}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div>
      <Badge kind="crimson" size="md">
        {t('bo.ad.res.hidden')}
      </Badge>
      {verbose ? (
        <p className="mt-1.5 text-[11.5px] font-bold text-danger">{t(REASONS[resolution.reason] ?? 'bo.ad.res.noProducts')}</p>
      ) : null}
    </div>
  );
}
