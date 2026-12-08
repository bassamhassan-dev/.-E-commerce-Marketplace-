import { PackageCheck, PackageX } from 'lucide-react';

import { useCopy } from '../../../lib/copy';
import { formatCount, nameOf } from '../../../lib/format';
import { Empty, Panel } from '../../backoffice/Panel';

/** What is about to stop selling, before it stops. */
export function StockCard({ catalog, products }) {
  const t = useCopy();
  const low = catalog.lowStock;
  const published = t('bo.count.published', { count: products.published });

  return (
    <Panel
      title={t('bo.dash.stock')}
      hint={
        catalog.outOfStock > 0
          ? t('bo.dash.stockOutOf', {
              out: t('bo.count.outOfStock', { count: catalog.outOfStock }),
              published,
            })
          : low.length > 0
            ? t('bo.dash.stockLow', {
                published,
                almost: t('bo.count.almostOut', { count: low.length }),
              })
            : t('bo.dash.stockAllGood', { published })
      }
    >
      {low.length === 0 && catalog.outOfStock === 0 ? (
        <Empty
          Icon={PackageCheck}
          title={t('bo.dash.stockEmpty')}
          hint={t('bo.dash.stockEmptyHint', { three: formatCount(3) })}
        />
      ) : (
        <ul className="flex flex-wrap gap-2">
          {catalog.outOfStock > 0 ? (
            <li className="inline-flex items-center gap-1.5 rounded-pill border border-danger/35 bg-danger-tint px-2.5 py-1 font-head text-[11px] font-extrabold text-danger">
              <PackageX className="h-3.5 w-3.5" strokeWidth={2.2} aria-hidden="true" />
              {t('bo.count.outShort', { count: catalog.outOfStock })}
            </li>
          ) : null}

          {low.map((product) => (
            <li
              key={product.id}
              className="inline-flex items-center gap-1.5 rounded-pill border border-gold/45 bg-gold-tint px-2.5 py-1 font-head text-[11px] font-extrabold text-gold-deep"
            >
              <span className="max-w-[220px] truncate">{nameOf(product.name)}</span>
              <span className="shrink-0 opacity-70">
                {t('bo.dash.stockLeft', { count: product.stock })}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
