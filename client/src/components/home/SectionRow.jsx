import { ArrowLeft } from 'lucide-react';

import { ProductCard } from './ProductCard';

/**
 * A shelf from the admin's own rows, drawn as a single row of products.
 *
 * Nothing here is hardcoded: the title, the products and the "see all" target
 * all come from /api/v1/merch, which resolves the shelf against the live
 * catalogue. A shelf that came back with one product is not sent at all, so
 * this never renders half a row.
 *
 * This is the first of the four shapes. The others differ on purpose: a row of
 * products, then category tiles, then a grid of stores, then cards.
 */
export function SectionRow({ title, products, seeAllLabel = 'شوف الكل', onSeeAll, onOpen }) {
  if (!products || products.length === 0) return null;

  return (
    <section className="mx-auto mt-7 w-full max-w-[1280px] scroll-mt-[112px] px-5 max-[900px]:scroll-mt-[150px] max-[560px]:px-3.5">
      <div className="mb-3.5 flex items-end justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="h-[24px] w-1 rounded-[3px] bg-gold" aria-hidden="true" />
          <h2 className="text-[21px] font-extrabold max-[760px]:text-[18px]">{title}</h2>
        </div>

        {onSeeAll ? (
          <button
            type="button"
            onClick={onSeeAll}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-pill px-3 py-1.5 text-[13.5px] font-bold text-link transition-colors hover:bg-link-tint"
          >
            {seeAllLabel}
            <ArrowLeft className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
          </button>
        ) : null}
      </div>

      <ul
        aria-label={title}
        className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto pb-1.5"
      >
        {products.map((product) => (
          <li
            key={product.id}
            className="w-[calc((100%-60px)/6)] shrink-0 snap-start max-[1024px]:w-[calc((100%-36px)/4)] max-[760px]:w-[46%]"
          >
            <ProductCard product={product} variant="grid" onOpen={onOpen} />
          </li>
        ))}
      </ul>
    </section>
  );
}
