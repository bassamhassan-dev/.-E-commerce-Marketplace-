import { useCopy } from '../../lib/copy';
import { nameOf, toDigits } from '../../lib/format';
import { imageSrcSet, imageUrl } from '../../lib/image';
import { Section, SeeAll } from './Section';

/**
 * Shape two: tiles, not a row of products.
 *
 * Each tile is a category the admin put on the shelf, opening the real
 * ?category=slug page. The photo is the admin's own when they set one and the
 * newest photo published in that category otherwise, so a tile is never a grey
 * box; a category with nothing published never arrives here at all.
 */
export function CategoryTiles({ title, categories, seeAllLabel, onPick, onSeeAll }) {
  const t = useCopy();

  if (!categories || categories.length === 0) return null;

  return (
    <Section title={title} action={onSeeAll ? <SeeAll onClick={onSeeAll} label={seeAllLabel} /> : null}>
      <ul
        aria-label={title}
        className="grid grid-cols-3 gap-3"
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
              <span className="relative block aspect-[4/3] overflow-hidden bg-ink-soft max-[560px]:aspect-square">
                {category.image ? (
                  <img
                    src={imageUrl(category.image.url, 'tile')}
                    srcSet={imageSrcSet(category.image.url, 'tile')}
                    sizes="(max-width: 560px) 30vw, 400px"
                    alt={category.image.alt || nameOf(category.name)}
                    width={800}
                    height={600}
                    loading="lazy"
                    decoding="async"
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
                    {nameOf(category.name) || category.slug}
                  </strong>
                  <small className="shrink-0 text-[11.5px] text-[#D8E0EA]">
                    {t('count.products', { count: toDigits(category.productCount) })}
                  </small>
                </span>
              </span>
            </a>
          </li>
        ))}
      </ul>
    </Section>
  );
}
