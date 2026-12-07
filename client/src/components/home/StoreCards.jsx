import { ArrowLeft, Store as StoreIcon } from 'lucide-react';

import { money, toArabicDigits } from '../../lib/format';

/**
 * Shape three: a grid of shops, not products and not category tiles.
 *
 * Each card is a store the admin put on the shelf: its name, the real spread of
 * its published prices and how many products it holds, all resolved by the
 * server. A store with nothing published never arrives here. The card opens the
 * catalogue filtered to that shop (?store=slug), which is a page that exists.
 */
export function StoreCards({ title, stores, seeAllLabel = 'شوف الكل', onPick, onSeeAll }) {
  if (!stores || stores.length === 0) return null;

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
        className="grid grid-cols-3 gap-3 max-[900px]:grid-cols-2 max-[560px]:grid-cols-1"
      >
        {stores.map((store) => (
          <li key={store.slug}>
            <a
              href={'/?store=' + encodeURIComponent(store.slug)}
              onClick={(event) => {
                if (!onPick || event.metaKey || event.ctrlKey || event.shiftKey) return;
                event.preventDefault();
                onPick({ slug: store.slug, name: store.name });
              }}
              className="group/store flex h-full items-center gap-3 rounded-md border border-line bg-surface p-3 shadow-1 transition-all duration-300 ease-out-soft hover:-translate-y-[3px] hover:border-line-strong hover:shadow-2"
            >
              <span className="relative grid h-[64px] w-[64px] shrink-0 place-items-center overflow-hidden rounded-sm bg-surface2">
                {store.image ? (
                  <img
                    src={store.image.url}
                    alt=""
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-[520ms] ease-out-soft group-hover/store:scale-[1.08]"
                  />
                ) : (
                  <StoreIcon className="h-6 w-6 text-muted" strokeWidth={1.6} aria-hidden="true" />
                )}
              </span>

              <span className="min-w-0 flex-1">
                <strong className="block truncate text-[15px] font-extrabold">{store.name}</strong>
                <span className="mt-0.5 block text-[12.5px] text-muted">
                  {toArabicDigits(store.productCount)} منتج
                </span>
                {store.priceFrom !== null && store.priceTo !== null ? (
                  <span className="mt-1 block text-[12.5px] font-bold text-link">
                    من {money(Math.round(store.priceFrom.amount / 100))} لـ{' '}
                    {money(Math.round(store.priceTo.amount / 100))}
                  </span>
                ) : null}
              </span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
