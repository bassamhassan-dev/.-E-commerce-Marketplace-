import { PackageCheck, PackageX } from 'lucide-react';

import { arabicCount, formatCount, nameOf, toArabicDigits } from '../../../lib/format';
import { Empty, Panel } from '../../backoffice/Panel';

/** What is about to stop selling, before it stops. */
export function StockCard({ catalog, products }) {
  const low = catalog.lowStock;

  return (
    <Panel
      title="المخزون"
      hint={
        catalog.outOfStock > 0
          ? `${arabicCount(catalog.outOfStock, { one: 'منتج خلص مخزونه', two: 'منتجين خلص مخزونهم', few: 'منتجات خلص مخزونها', many: 'منتج خلص مخزونه' })} من ${formatCount(products.published)} منشور`
          : low.length > 0
            ? `${formatCount(products.published)} منتج منشور، و${arabicCount(low.length, { one: 'واحد قرب يخلص', two: 'اتنين قربوا يخلصوا', few: 'قربوا يخلصوا', many: 'واحد قرب يخلص' })}`
            : `${formatCount(products.published)} منتج منشور، وكلهم ليهم مخزون`
      }
    >
      {low.length === 0 && catalog.outOfStock === 0 ? (
        <Empty
          Icon={PackageCheck}
          title="كل المنتجات المنشورة ليها مخزون"
          hint={`مفيش منتج باقي فيه ${toArabicDigits(3)} قطع أو أقل.`}
        />
      ) : (
        <ul className="flex flex-wrap gap-2">
          {catalog.outOfStock > 0 ? (
            <li className="inline-flex items-center gap-1.5 rounded-pill border border-danger/35 bg-danger-tint px-2.5 py-1 font-head text-[11px] font-extrabold text-danger">
              <PackageX className="h-3.5 w-3.5" strokeWidth={2.2} aria-hidden="true" />
              {arabicCount(catalog.outOfStock, {
                one: 'منتج خلص',
                two: 'منتجين خلصوا',
                few: 'منتجات خلصت',
                many: 'منتج خلص',
              })}
            </li>
          ) : null}

          {low.map((product) => (
            <li
              key={product.id}
              className="inline-flex items-center gap-1.5 rounded-pill border border-gold/45 bg-gold-tint px-2.5 py-1 font-head text-[11px] font-extrabold text-gold-deep"
            >
              <span className="max-w-[220px] truncate">{nameOf(product.name)}</span>
              <span className="shrink-0 opacity-70">باقي {toArabicDigits(product.stock)}</span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
