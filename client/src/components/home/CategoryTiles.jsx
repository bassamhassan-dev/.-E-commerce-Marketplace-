import { ArrowLeft } from 'lucide-react';

import { toArabicDigits } from '../../lib/format';

/**
 * Shape two: tiles, not a row of products.
 *
 * Each tile is a category the admin put on the shelf, opening the real
 * ?category=slug page. The photo is the admin's own when they set one and the
 * newest photo published in that category otherwise, so a tile is never a grey
 * box; a category with nothing published never arrives here at all.
 */
export function CategoryTiles({ title, categories, seeAllLabel = 'شوف الكل', onPick, onSeeAll }) {
  if (!categories || categories.length === 0) return null;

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
        className="grid grid-cols-4 gap-3 max-[1024px]:grid-cols-3 max-[760px]:grid-cols-2"
      >
        {categories.map((category) => (
          <li key={category.slug}>
            <a
              href={'/?category=' + encodeURIComponent(category.slug)}
              onClick={(event) => {
                if (!onPick || event.metaKey || event.ctrlKey || event.shiftKey) return;
                event.preventDefault();
                onPick(category.slug);
              }}
              className="group/tile relative block overflow-hidden rounded-md border border-line bg-surface2 shadow-1 transition-all duration-300 ease-out-soft hover:-translate-y-[3px] hover:shadow-2"
            >
              <span className="relative block aspect-[4/3] overflow-hidden bg-ink-soft">
                {category.image ? (
                  <img
                    src={category.image.url}
                    alt={category.image.alt || (category.name && category.name.ar) || ''}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-[620ms] ease-out-soft group-hover/tile:scale-[1.07]"
                  />
                ) : (
                  <span className="grid h-full w-full place-items-center bg-surface2" />
                )}
                <span
                  className="absolute inset-0 bg-[linear-gradient(0deg,rgba(15,30,27,0.86)_0%,rgba(15,30,27,0.12)_58%,transparent_100%)]"
                  aria-hidden="true"
                />
                <span className="absolute inset-x-0 bottom-0 flex items-baseline justify-between gap-2 px-3 pb-2.5 text-white">
                  <strong className="text-[14.5px] font-extrabold max-[560px]:text-[13.5px]">
                    {(category.name && category.name.ar) || category.slug}
                  </strong>
                  <small className="shrink-0 text-[11.5px] text-[#D8E0EA]">
                    {toArabicDigits(category.productCount)} منتج
                  </small>
                </span>
              </span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
