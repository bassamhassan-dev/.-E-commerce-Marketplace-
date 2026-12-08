import { Boxes, PackageX, Store } from 'lucide-react';

import { useCopy } from '../../../lib/copy';
import { formatCount, nameOf } from '../../../lib/format';
import { Empty, Panel } from '../../backoffice/Panel';

function Stat({ label, value, Icon, tone }) {
  return (
    <div className="flex items-center gap-2">
      <span
        className={
          tone === 'danger'
            ? 'grid h-7 w-7 place-items-center rounded-sm bg-danger-tint text-danger'
            : 'grid h-7 w-7 place-items-center rounded-sm bg-surface2 text-muted'
        }
        aria-hidden="true"
      >
        <Icon className="h-[14px] w-[14px]" strokeWidth={2.2} />
      </span>
      <div>
        <p className="font-head text-[14px] font-extrabold leading-none text-body">
          {formatCount(value)}
        </p>
        <p className="mt-0.5 text-[10.5px] text-muted">{label}</p>
      </div>
    </div>
  );
}

/**
 * The catalogue and the shops behind it, in one quiet row: how much is for sale,
 * how much is not, and which products are one order away from disappearing.
 */
export function CatalogHealth({ catalog, stores }) {
  const t = useCopy();

  return (
    <Panel
      title={t('bo.ad.catalog.title')}
      hint={t('bo.ad.catalog.shops', { count: stores.active, total: formatCount(stores.total) })}
    >
      <div className="grid grid-cols-4 gap-3 max-[900px]:grid-cols-2">
        <Stat label={t('bo.ad.catalog.published')} value={catalog.published} Icon={Boxes} />
        <Stat label={t('bo.ad.catalog.draft')} value={catalog.draft} Icon={Boxes} />
        <Stat label={t('bo.ad.catalog.hidden')} value={catalog.hidden} Icon={Boxes} />
        <Stat
          label={t('bo.ad.catalog.outOfStock')}
          value={catalog.outOfStock}
          Icon={PackageX}
          tone="danger"
        />
      </div>

      <div className="mt-3.5 border-t border-line pt-3">
        <p className="mb-2 flex items-center gap-1.5 font-head text-[11.5px] font-extrabold text-body">
          <PackageX
            className="h-[13px] w-[13px] text-danger"
            strokeWidth={2.2}
            aria-hidden="true"
          />
          {t('bo.ad.catalog.lowTitle')}
        </p>

        {catalog.lowStock.length === 0 ? (
          <Empty
            Icon={Store}
            title={t('bo.ad.catalog.lowEmptyTitle')}
            hint={t('bo.ad.catalog.lowEmptyHint')}
          />
        ) : (
          <ul className="flex flex-wrap gap-1.5">
            {catalog.lowStock.map((product) => (
              <li
                key={product.id}
                className="inline-flex max-w-full items-center gap-2 rounded-pill border border-line bg-surface2 px-2.5 py-1"
              >
                <span className="truncate text-[11.5px] font-bold text-body">
                  {nameOf(product.name) || product.slug}
                </span>
                <span className="shrink-0 rounded-pill bg-danger-tint px-1.5 py-0.5 font-head text-[10px] font-extrabold text-danger">
                  {t('bo.ad.catalog.left', { n: formatCount(product.stock) })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Panel>
  );
}
