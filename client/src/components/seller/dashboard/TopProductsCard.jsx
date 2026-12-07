import { Package } from 'lucide-react';

import { formatCount, formatMoney, nameOf, toArabicDigits } from '../../../lib/format';
import { Empty, Panel } from '../../backoffice/Panel';
import { imageUrl } from '../../../lib/image';

/** What actually moved, by unit: a shop restocks what leaves, not what earns. */
export function TopProductsCard({ rows, rangeDays }) {
  return (
    <Panel
      title="أكتر منتجات بتبيع"
      hint={rows.length ? `بترتيب الكمية في آخر ${toArabicDigits(rangeDays)} يوم` : null}
    >
      {rows.length === 0 ? (
        <Empty
          Icon={Package}
          title="مفيش مبيعات لسه"
          hint="أول طلب يتم، المنتجات اللي فيه هتظهر هنا."
        />
      ) : (
        <ul className="flex flex-col gap-2.5">
          {rows.map((row) => (
            <li key={row.sku} className="flex items-center gap-2.5">
              {row.image ? (
                <img
                  src={imageUrl(row.image, 'thumb')}
                  alt=""
                  className="h-9 w-9 shrink-0 rounded-sm border border-line object-cover"
                  loading="lazy"
                />
              ) : (
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-sm bg-surface2 text-muted">
                  <Package className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate font-head text-[12.5px] font-extrabold text-body">
                  {nameOf(row.name)}
                </p>
                <p className="mt-0.5 truncate text-[10.5px] text-muted" dir="ltr">
                  {row.sku}
                </p>
              </div>
              <div className="shrink-0 text-end">
                <p className="font-head text-[12.5px] font-extrabold text-body">
                  {formatCount(row.quantity)}
                </p>
                <p className="text-[10.5px] text-muted">
                  {formatMoney(row.value, { compact: true })}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
