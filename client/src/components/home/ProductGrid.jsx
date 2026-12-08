import { ChevronDown, RotateCcw, SearchX } from 'lucide-react';

import { useCopy } from '../../lib/copy';
import { nameOf, toDigits } from '../../lib/format';
import { cn } from '../../lib/utils';
import { Section } from './Section';
import { SectionNotice } from './SectionNotice';
import { ChipsSkeleton, ProductGridSkeleton } from '../ui/skeleton';
import { ProductCard } from './ProductCard';

/* Used only when the API is unreachable and the grid is showing sample data;
   with a live catalogue the chips are whatever /api/v1/categories returned. */
const FALLBACK_FILTERS = [
  { value: 'all', key: 'cat.all' },
  { value: 'electronics', key: 'cat.electronics' },
  { value: 'fashion', key: 'cat.fashion' },
  { value: 'home', key: 'cat.home' },
  { value: 'gaming', key: 'cat.gaming' },
];

/**
 * The main grid. It renders whatever `/api/v1/products` returned; when the API
 * is unreachable it renders the prototype catalogue instead. That fallback is a
 * development convenience and it carries no badge: a shopper never sees a label
 * about where the data came from or that the API is down.
 */
export function ProductGrid({
  items,
  chips,
  source,
  loading,
  error = null,
  onRetry,
  query,
  category,
  onCategoryChange,
  store,
  onClearStore,
  onClearSearch,
  onOpen,
  sort = null,
  total = 0,
  page = 1,
  pages = 1,
  loadingMore = false,
  onMore,
}) {
  const t = useCopy();
  const filters =
    chips && chips.length
      ? [
          { value: 'all', key: 'cat.all' },
          ...chips.map((chip) => ({ value: chip.slug, label: chip.label })),
        ]
      : FALLBACK_FILTERS;
  const needle = query.trim();

  /* The sample fallback has no server to search for it, so a chip's own label,
     in whichever language is being read, is what a typed category matches. */
  const labelForCat = (cat) => nameOf((chips || []).find((chip) => chip.slug === cat)?.label) || '';

  /* With a live catalogue the server has already filtered by category, store and
     search, so the grid renders exactly what came back. The sieve below is only
     for the sample fallback, which has no server behind it. */
  const visible =
    source === 'api'
      ? items
      : items.filter((product) => {
          const inCategory = category === 'all' || product.cat === category;
          const inQuery =
            !needle ||
            product.title.includes(needle) ||
            (product.catLabel || '').includes(needle) ||
            (labelForCat(product.cat) || '').includes(needle);
          return inCategory && inQuery;
        });

  /* The heading agrees with what the grid is showing: a search is not a pick for
     you, and a store or a category names itself. */
  const categoryLabel = (chips || []).find((chip) => chip.slug === category)?.label || null;
  const heading = needle
    ? t('grid.searchResults', { q: needle })
    : store
      ? t('grid.storeProducts', { store: nameOf(store.name) })
      : category !== 'all'
        ? nameOf(categoryLabel) || t('grid.categoryProducts')
        : sort === 'newest'
          ? t('grid.newest')
          : t('grid.forYou');

  /* What to say when there is nothing to show. The word comes back to the
     customer, so they can see what was searched and change it. */
  const emptyTitle = needle
    ? t('grid.emptySearch', { q: needle })
    : store
      ? t('grid.emptyStore', { store: nameOf(store.name) })
      : category !== 'all'
        ? t('grid.emptyCategory')
        : t('grid.emptyAll');

  const emptyDetail = needle
    ? t('grid.emptySearchDetail')
    : store
      ? t('grid.emptyStoreDetail')
      : t('grid.emptyDetail');

  return (
    <Section
      id="grid"
      title={heading}
      action={
        store ? (
          <button
            type="button"
            onClick={onClearStore}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-pill border border-gold bg-gold/15 px-3 py-[7px] text-[13px] font-bold text-body transition-colors hover:bg-gold/25"
          >
            {t('grid.showingStore', { store: nameOf(store.name) })}
            <span aria-hidden="true" className="text-[15px] leading-none">
              ×
            </span>
            <span className="sr-only">{t('grid.clearStore')}</span>
          </button>
        ) : null
      }
    >
      <div className="-mt-1 mb-3.5 flex flex-wrap items-center justify-between gap-3">
        {loading && !(chips && chips.length) ? (
          <ChipsSkeleton />
        ) : (
          <div
            role="tablist"
            aria-label={t('grid.filterByCategory')}
            className="no-scrollbar -mx-1 flex w-full flex-nowrap gap-1.5 overflow-x-auto px-1 pb-1 max-[560px]:mx-0 max-[560px]:flex-wrap max-[560px]:content-start max-[560px]:justify-start max-[560px]:gap-1.5 max-[560px]:overflow-visible max-[560px]:px-0 max-[560px]:pb-0"
          >
            {filters.map((filter) => (
              <button
                key={filter.value}
                type="button"
                role="tab"
                aria-selected={category === filter.value}
                onClick={() => onCategoryChange(filter.value)}
                className={cn(
                  'shrink-0 rounded-pill border border-line bg-chip px-3 py-[7px] text-[13px] font-bold text-muted transition-all duration-200 ease-out-soft hover:-translate-y-px hover:border-line-strong hover:text-body max-[560px]:px-2.5 max-[560px]:text-[12.5px]',
                  category === filter.value &&
                    'border-chip-on bg-chip-on text-chip-on-text hover:border-chip-on hover:text-chip-on-text',
                )}
              >
                {filter.key ? t(filter.key) : nameOf(filter.label)}
              </button>
            ))}
          </div>
        )}
      </div>

      {loading ? (
        <ProductGridSkeleton count={10} />
      ) : error && !visible.length ? (
        /* The catalogue did not load: say it, and offer the retry, rather than
           standing sample products in for the real ones. */
        <SectionNotice
          message={t('grid.failed')}
          onRetry={onRetry}
        />
      ) : visible.length ? (
        <ul className="grid grid-cols-5 gap-3 max-[1400px]:grid-cols-4 max-[1180px]:grid-cols-3 max-[760px]:grid-cols-2 max-[560px]:gap-2.5">
          {visible.map((product, index) => (
            <li key={category + '|' + needle + '|' + product.id}>
              <ProductCard product={product} index={index} onOpen={onOpen} />
            </li>
          ))}
        </ul>
      ) : (
        <div
          role="status"
          aria-live="polite"
          className="flex flex-col items-center rounded-lg border border-dashed border-line-strong bg-surface px-6 py-14 text-center shadow-1 max-[560px]:px-4 max-[560px]:py-10"
        >
          <span
            className="flex h-12 w-12 items-center justify-center rounded-pill bg-gold/15 text-gold-strong"
            aria-hidden="true"
          >
            <SearchX className="h-6 w-6" strokeWidth={1.7} />
          </span>
          <h3 className="mt-4 font-head text-[20px] font-extrabold text-body max-[560px]:text-[17px]">
            {emptyTitle}
          </h3>
          <p className="mt-2 max-w-[460px] text-[13.5px] leading-relaxed text-muted">
            {emptyDetail}
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={onClearSearch}
              className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-pill bg-gold px-6 font-head text-[14px] font-extrabold text-ink transition-all duration-200 ease-out-soft hover:-translate-y-px hover:bg-gold-strong hover:shadow-gold active:scale-[0.98]"
            >
              <RotateCcw className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              {t('grid.showAll')}
            </button>
            <a
              href="#cats"
              className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-pill border border-line-strong px-5 text-[13.5px] font-bold text-link-text transition-colors duration-200 hover:border-link hover:bg-link-tint"
            >
              {t('grid.browseCategories')}
            </a>
          </div>
        </div>
      )}

      {/* The end of the list is never a mystery: what is on screen, out of how
          many there are for the filter that is actually applied. */}
      {!loading && visible.length && source === 'api' ? (
        <div className="mt-6 flex flex-col items-center gap-3">
          <p className="text-[13px] text-muted" role="status" aria-live="polite">
            {visible.length < total
              ? t('grid.showingOf', { shown: toDigits(visible.length), total: toDigits(total) })
              : t('grid.allOf', { total: toDigits(total) })}
          </p>
          {visible.length < total ? (
            <button
              type="button"
              onClick={onMore}
              disabled={loadingMore || page >= pages}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-pill border-[1.5px] border-gold px-7 font-head text-[14px] font-extrabold text-gold-strong transition-all duration-200 ease-out-soft hover:-translate-y-px hover:bg-gold hover:text-ink disabled:cursor-wait disabled:opacity-70 max-[560px]:w-full"
            >
              {loadingMore ? t('grid.loadingMore') : t('grid.more')}
              {loadingMore ? null : (
                <ChevronDown className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
              )}
            </button>
          ) : null}
        </div>
      ) : null}
    </Section>
  );
}
