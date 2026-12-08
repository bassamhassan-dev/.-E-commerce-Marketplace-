import { useCopy } from '../../lib/copy';
import { money, nameOf, toDigits } from '../../lib/format';
import { Section, SeeAll } from './Section';

/** The letter a shop is recognised by until it has a logo of its own. */
function monogram(name) {
  const trimmed = String(name || '').trim();
  return trimmed ? trimmed[0] : nameOf({ ar: '؟', en: '?' });
}

/**
 * Shape three: shops, not products and not category tiles.
 *
 * A card is the shop's name, its real published product count and the real
 * spread of its prices, all resolved by the server. It carries no photo: a shop
 * is not a product, and whichever product it happened to publish last says
 * nothing about it, so the name and its first letter do the work until real
 * logos exist. A shop with nothing published never becomes a card.
 */
export function StoreCards({ title, stores, seeAllLabel, onPick, onSeeAll }) {
  const t = useCopy();

  if (!stores || stores.length === 0) return null;

  return (
    <Section title={title} action={onSeeAll ? <SeeAll onClick={onSeeAll} label={seeAllLabel} /> : null}>
      <ul
        aria-label={title}
        className="grid grid-cols-4 gap-3 max-[1024px]:grid-cols-3 max-[760px]:grid-cols-2 max-[420px]:grid-cols-1"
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
              className="group/store flex h-full flex-col gap-2.5 rounded-md border border-line bg-surface p-3.5 shadow-1 transition-all duration-300 ease-out-soft hover:-translate-y-[3px] hover:border-line-strong hover:shadow-2"
            >
              <span className="flex items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className="grid h-[42px] w-[42px] shrink-0 place-items-center rounded-sm bg-ink font-head text-[19px] font-extrabold text-gold transition-colors duration-300 group-hover/store:bg-gold group-hover/store:text-ink"
                >
                  {monogram(store.name)}
                </span>
                <strong className="min-w-0 flex-1 truncate text-[15px] font-extrabold">
                  {store.name}
                </strong>
              </span>

              <span className="mt-auto flex items-baseline justify-between gap-2 border-t border-line pt-2.5">
                <span className="text-[12.5px] text-muted">
                  {t('count.products', { count: toDigits(store.productCount) })}
                </span>
                {store.priceFrom !== null && store.priceTo !== null ? (
                  <span className="text-[12.5px] font-bold text-link" dir="rtl">
                    {money(Math.round(store.priceFrom.amount / 100))} —{' '}
                    {money(Math.round(store.priceTo.amount / 100))}
                  </span>
                ) : null}
              </span>
            </a>
          </li>
        ))}
      </ul>
    </Section>
  );
}
