import { useRef, useState } from 'react';
import { Check, Heart, Plus, ShoppingCart, Star, Zap } from 'lucide-react';

import { lineFor, useCart } from '../../context/CartContext';
import { useToast } from '../../context/ToastContext';
import { addToWishlist } from '../../api/catalog';
import { useCopy } from '../../lib/copy';
import { discountPercent, money, nameOf, toDigits } from '../../lib/format';
import { productPath } from '../../lib/router';
import { cn } from '../../lib/utils';
import { Badge } from '../ui/badge';
import { imageSrcSet, imageUrl } from '../../lib/image';

const BADGE_KIND = { ink: 'ink', link: 'link', gold: 'gold', crimson: 'crimson' };

function Stars({ rating }) {
  const filled = Math.round(rating);
  return (
    <span className="inline-flex gap-px" aria-hidden="true">
      {[0, 1, 2, 3, 4].map((index) => (
        <Star
          key={index}
          className={cn(
            'h-[13px] w-[13px]',
            index < filled ? 'fill-gold text-gold' : 'fill-line-strong text-line-strong',
          )}
          strokeWidth={0}
        />
      ))}
    </span>
  );
}

/**
 * One product card, two layouts:
 *  - `flash` : the compact card in the deals strip (discount badge, quick add)
 *  - `grid`  : the taller card in the main grid (category chip, rating, CTA)
 *
 * A product from the API has no rating and may have no strikethrough price, so
 * both are optional here rather than faked.
 */
export function ProductCard({ product, variant = 'grid', index = 0, onOpen }) {
  const { add, remove, items } = useCart();
  const { show } = useToast();
  const [busy, setBusy] = useState(false);
  /* The guard is a ref, not the state above: two taps in the same tick both
     read the state as it was rendered, and the second one would still post. */
  const inFlight = useRef(false);
  const line = lineFor(items, product.id, product.variantId);
  const t = useCopy();
  const title = nameOf(product.name) || product.title;
  const off = discountPercent(product.price, product.old);
  const isFlash = variant === 'flash';
  const href = productPath(product.slug || product.id);

  /* A plain link, so middle-click and "open in new tab" still work; the click
     handler only takes over the ordinary left click. */
  function open(event) {
    if (
      !onOpen ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      event.button !== 0
    )
      return;
    event.preventDefault();
    onOpen(product.slug || product.id);
  }

  async function save() {
    try {
      await addToWishlist(product.id);
      show(t('card.addedWishlist'));
    } catch {
      show('سجّل دخولك الأول عشان تحفظ المنتج في المفضلة.');
    }
  }

  /**
   * One button, two states.
   *
   * "Add" sends the pair of ids the API buys; once the cart holds that line the
   * same button says so, and a second tap takes the line back out, which is the
   * undo a shopper wants after a misclick. The ref guard is the other half of
   * that: a tap still in flight cannot send a second add, so the two taps that
   * used to arrive together now arrive as one.
   */
  async function toggleCart() {
    if (inFlight.current) return;

    /* A cart line is a variant, not a product: the card carries the id of the
       variant it is priced with, and that pair is what the API takes. */
    if (!product.variantId) {
      show(t('card.cantAdd'));
      return;
    }

    inFlight.current = true;
    setBusy(true);
    try {
      if (line) {
        const removed = await remove(line.id);
        if (removed) show(t('card.removedFromCart', { title }));
        return;
      }

      const added = await add({
        productId: product.id,
        variantId: product.variantId,
        quantity: 1,
      });

      /* Only a line the server accepted is announced: the confirmation used to
         be printed before the answer came back, so a rejected add still read as
         one. */
      if (added) show(t('card.addedToCart', { title }));
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return (
    <article
      className={cn(
        'group relative flex h-full flex-col overflow-hidden rounded-md border border-line bg-surface transition-all duration-300 ease-out-soft',
        isFlash
          ? 'hover:-translate-y-[3px] hover:border-line-strong hover:shadow-2'
          : 'hover:-translate-y-[3px] hover:shadow-2 hover:border-line-strong',
        !isFlash && 'card-pop',
      )}
      style={!isFlash ? { animationDelay: Math.min(index, 8) * 35 + 'ms' } : undefined}
    >
      <div className="relative aspect-square overflow-hidden bg-surface2">
        <img
          src={imageUrl(product.img, 'card')}
          srcSet={imageSrcSet(product.img, 'card')}
          sizes="(max-width: 760px) 46vw, (max-width: 1180px) 24vw, 240px"
          alt={nameOf(product.name) || product.title}
          width={820}
          height={820}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover transition-transform duration-[620ms] ease-out-soft group-hover:scale-[1.07]"
        />

        {/* The click target over the photo. The title below is the link the
            keyboard and a screen reader use, so this one stays out of the tab
            order and out of the accessibility tree. */}
        <a
          href={href}
          onClick={open}
          tabIndex={-1}
          aria-hidden="true"
          className="absolute inset-0 z-[1]"
        />

        {isFlash && off ? (
          <span className="pointer-events-none absolute start-2 top-2 rounded-pill bg-danger-bg px-2 py-0.5 font-head text-[10.5px] font-extrabold text-white">
            {t('card.discount', { off })}
          </span>
        ) : null}

        {!isFlash && product.badge ? (
          <Badge
            kind={BADGE_KIND[product.badgeKind] || 'ink'}
            className="pointer-events-none absolute start-2 top-2"
          >
            {nameOf(product.badge)}
          </Badge>
        ) : null}

        {/* A live product carries compareAtPrice, so the discount is real data. */}
        {!isFlash && !product.badge && off ? (
          <Badge kind="crimson" className="pointer-events-none absolute start-2 top-2">
            {t('card.discount', { off })}
          </Badge>
        ) : null}

        <button
          type="button"
          onClick={save}
          aria-label={t('card.addWishlist')}
          className="absolute end-2 top-2 z-10 grid h-[30px] w-[30px] place-items-center rounded-full bg-surface/92 text-muted shadow-1 transition-all duration-200 hover:scale-110 hover:text-danger"
        >
          <Heart className="h-[15px] w-[15px]" strokeWidth={1.8} aria-hidden="true" />
        </button>

        {isFlash ? (
          <button
            type="button"
            onClick={toggleCart}
            disabled={busy}
            aria-pressed={Boolean(line)}
            aria-label={
              line ? t('card.inCartLabel', { title }) : t('card.addToCartLabel', { title })
            }
            className={cn(
              'absolute bottom-2 end-2 z-10 grid h-[34px] w-[34px] place-items-center rounded-full transition-all duration-300 ease-out-soft hover:scale-105',
              /* In the cart the mark stays out on the photo: a state that only
                 appears on hover is a state nobody sees on a phone. */
              line
                ? 'bg-link text-white shadow-1'
                : 'translate-y-1.5 scale-90 bg-gold text-ink opacity-0 shadow-gold hover:bg-gold-strong group-hover:translate-y-0 group-hover:scale-100 group-hover:opacity-100 group-focus-within:translate-y-0 group-focus-within:opacity-100',
            )}
          >
            {line ? (
              <Check className="h-[17px] w-[17px]" strokeWidth={2.6} aria-hidden="true" />
            ) : (
              <Plus className="h-[17px] w-[17px]" strokeWidth={2.2} aria-hidden="true" />
            )}
          </button>
        ) : null}
      </div>

      <div
        className={cn(
          'flex flex-1 flex-col',
          isFlash ? 'gap-1.5 px-[11px] pb-3 pt-2.5' : 'gap-1.5 px-3 pb-3 pt-2.5',
        )}
      >
        {isFlash ? (
          <span className="inline-flex items-center gap-1 font-head text-[10.5px] font-extrabold text-gold-deep">
            <Zap className="h-3 w-3 fill-current" strokeWidth={0} aria-hidden="true" />
            {nameOf(product.tag) || t('card.flash')}
          </span>
        ) : (
          <span className="self-start rounded-pill bg-link-tint px-2 py-0.5 font-head text-[10.5px] font-extrabold text-link-deep">
            {nameOf(product.catLabel)}
          </span>
        )}

        <h3
          className={cn(
            'clamp-2 font-bold leading-[1.45] text-body transition-colors group-hover:text-link-text',
            isFlash
              ? 'min-h-[2.9em] text-[13px]'
              : 'min-h-[2.9em] text-sm max-[560px]:text-[12.5px]',
          )}
        >
          <a href={href} onClick={open}>
            {nameOf(product.name) || product.title}
          </a>
        </h3>

        {!isFlash && product.rating ? (
          <p className="flex items-center gap-1.5 text-xs text-muted max-[560px]:text-[11px]">
            <Stars rating={product.rating} />
            <b className="font-extrabold text-body">{product.rating.toFixed(1)}</b>
            <span>
              {t('card.reviews', { count: toDigits(Number(product.reviews || 0)) })}
            </span>
          </p>
        ) : null}

        <div className={cn('flex flex-wrap items-baseline gap-[7px]', isFlash && 'mt-auto')}>
          <span
            className={cn(
              'font-head font-extrabold text-body',
              isFlash ? 'text-[15px]' : 'text-[15px] max-[560px]:text-[13.5px]',
            )}
          >
            {toDigits(product.price)}
            <span className="ms-1 text-[11px] font-bold text-muted">{t('card.currency')}</span>
          </span>
          {off ? (
            <span className="text-xs text-muted line-through">
              {toDigits(Number(product.old))}
            </span>
          ) : null}
        </div>

        {!isFlash ? (
          <button
            type="button"
            onClick={toggleCart}
            disabled={busy}
            aria-pressed={Boolean(line)}
            aria-label={line ? t('card.inCartLabel', { title }) : undefined}
            className={cn(
              'mt-auto inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-pill font-head text-[13.5px] font-extrabold transition-all duration-200 active:scale-[0.97] disabled:opacity-70 max-[560px]:min-h-[36px] max-[560px]:text-[12.5px]',
              line
                ? 'border-[1.5px] border-link bg-link-tint text-link-deep hover:bg-link-tint/70'
                : 'bg-gold text-ink hover:bg-gold-strong hover:shadow-gold',
            )}
          >
            {line ? (
              <Check className="h-4 w-4" strokeWidth={2.4} aria-hidden="true" />
            ) : (
              <ShoppingCart className="h-4 w-4" strokeWidth={1.9} aria-hidden="true" />
            )}
            {line ? t('card.inCart') : t('card.addToCart')}
          </button>
        ) : null}
      </div>
    </article>
  );
}

export { money };
