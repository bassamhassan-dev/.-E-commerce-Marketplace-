import { ProductCard } from './ProductCard';
import { Section, SeeAll } from './Section';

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
export function SectionRow({ title, products, seeAllLabel, onSeeAll, onOpen }) {
  if (!products || products.length === 0) return null;

  return (
    <Section title={title} action={onSeeAll ? <SeeAll onClick={onSeeAll} label={seeAllLabel} /> : null}>
      <ul
        aria-label={title}
        className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto pb-1.5 max-[560px]:flex-wrap max-[560px]:gap-2 max-[560px]:overflow-visible"
      >
        {products.map((product) => (
          <li
            key={product.id}
            className="w-[calc((100%-48px)/5)] shrink-0 snap-start max-[1400px]:w-[calc((100%-36px)/4)] max-[1180px]:w-[calc((100%-24px)/3)] max-[760px]:w-[calc((100%-12px)/2)] max-[560px]:w-[calc((100%-8px)/2)]"
          >
            <ProductCard product={product} variant="grid" onOpen={onOpen} />
          </li>
        ))}
      </ul>
    </Section>
  );
}
