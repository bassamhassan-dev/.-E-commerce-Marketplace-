import { useCopy } from '../../lib/copy';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  Heart,
  Minus,
  Plus,
  RotateCcw,
  MessageCircle,
  ShoppingCart,
  Star,
  Store,
  Truck,
  Wallet,
} from 'lucide-react';

import { loadGrid, loadProduct } from '../../api/catalog';
import { startConversation } from '../../api/chat';
import { ProductPageSkeleton } from '../ui/skeleton';
import { brandName } from '../../brand';
import { useAuth } from '../../context/AuthContext';
import { useCart, lineFor } from '../../context/CartContext';
import { useToast } from '../../context/ToastContext';
import { discountPercent, nameOf, toDigits } from '../../lib/format';
import { currentUrl, messagesPath, navigate } from '../../lib/router';
import { cn } from '../../lib/utils';
import { ProductCard } from '../home/ProductCard';
import { Reveal } from '../Reveal';
import { Badge } from '../ui/badge';
import { imageSrcSet, imageUrl } from '../../lib/image';

import { product } from '../../lib/copy/product';
import { registerCopy } from '../../lib/copy';

/* This screen's words come with its chunk: the storefront carries none of them. */
registerCopy(product);

// The cart has no client-side cap: the API and the stock are the limit.
const MAX_QTY = 99;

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

function Money({ value, className }) {
  const t = useCopy();

  return (
    <span className={className}>
      {toDigits(Number(value))}
      <span className="ms-1 text-[0.55em] font-bold text-muted">{t('product.currency')}</span>
    </span>
  );
}

const promisesFor = (t) => [
  { icon: Truck, title: t('product.perkDelivery'), note: t('product.perkDeliveryNote') },
  { icon: RotateCcw, title: t('product.perkReturns'), note: t('product.perkReturnsNote') },
  { icon: Wallet, title: t('product.perkCod'), note: t('product.perkCodNote') },
];

/**
 * The product page.
 *
 * It shows what the public API actually returns and nothing more: no stock
 * counts (the public serializer hides them), no invented ratings, no invented
 * reviews. When the API cannot be reached the page renders the sample catalogue
 * instead and says so, the same way the grid does.
 */
export function ProductPage({ slug, onOpen, onBack, onHome, onPickCategory }) {
  const t = useCopy();
  const [state, setState] = useState({ product: null, source: null, error: null, loading: true });
  const [activeImage, setActiveImage] = useState(0);
  const [variantId, setVariantId] = useState(null);
  const [qty, setQty] = useState(1);
  const [related, setRelated] = useState([]);
  const { add, remove, items } = useCart();
  const [busy, setBusy] = useState(false);
  /* A ref, because two taps in the same tick both read the rendered state and
     the second one would still post the same add. */
  const inFlight = useRef(false);
  const { isSignedIn } = useAuth();
  const { show } = useToast();
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    let alive = true;
    setState({ product: null, source: null, error: null, loading: true });
    setActiveImage(0);
    setVariantId(null);
    setQty(1);

    loadProduct(slug).then((result) => {
      if (!alive) return;
      setState({ ...result, loading: false });
    });

    return () => {
      alive = false;
    };
  }, [slug]);

  useEffect(() => {
    let alive = true;
    loadGrid().then((result) => {
      if (alive) setRelated(result.items);
    });
    return () => {
      alive = false;
    };
  }, []);

  const product = state.product;

  useEffect(() => {
    document.title = product
      ? (nameOf(product.name) || product.title) + ' — ' + brandName()
      : brandName() + ' — ' + t('app.title');
  }, [product, t]);

  const variants = product && product.variants ? product.variants : [];
  const selectable = variants.filter((variant) => variant.isActive);
  const selected = selectable.length
    ? selectable.find((variant) => variant.id === variantId) ||
      selectable.find((variant) => variant.inStock) ||
      selectable[0]
    : null;

  const price = selected ? selected.price : product ? product.price : 0;
  const old = selected ? selected.old : product ? product.old : null;
  const available = selected ? selected.inStock : product ? product.inStock : false;
  /* The cart already holds this option, so the button under the quantity has a
     second state to be in, and the click that follows takes the line out. */
  const line = lineFor(items, product && product.id, selected && selected.id);
  const off = discountPercent(price, old);

  /* A question about this product goes to the shop's own inbox, in the thread
     the two of them already share. Signing in first is the only detour. */
  async function askSeller() {
    if (!isSignedIn) {
      navigate('/signin?next=' + encodeURIComponent(currentUrl()));
      return;
    }

    setAsking(true);
    try {
      const conversation = await startConversation({ storeSlug: product.storeSlug });
      navigate(messagesPath(conversation.id));
    } catch (error) {
      show(error?.message || t('product.chatFailed'));
    } finally {
      setAsking(false);
    }
  }

  const similar = useMemo(() => {
    if (!product) return [];
    const others = related.filter((item) => item.id !== product.id);
    const sameCat = others.filter((item) => item.cat === product.cat);
    const rest = others.filter((item) => item.cat !== product.cat);
    return [...sameCat, ...rest].slice(0, 5);
  }, [related, product]);

  /**
   * The same button adds and removes.
   *
   * Once the cart holds the chosen option the button says so, and a second tap
   * removes that line, which is the undo for a shopper who added by mistake and
   * would otherwise have to open the drawer to fix it. While a click is in
   * flight it cannot send another, so a double tap is one add.
   */
  async function toggleCart() {
    if (!product || !available || inFlight.current) return;
    // The cart is the server's: it needs the ids of the product and the variant
    // it is buying, and it reads the price itself when the line is added.
    if (!selected) {
      show(t('product.unavailable'));
      return;
    }

    const name = nameOf(product.name) || product.title;
    inFlight.current = true;
    setBusy(true);
    try {
      if (line) {
        const removed = await remove(line.id);
        if (removed) show(t('product.removed', { name }));
        return;
      }

      const added = await add({ productId: product.id, variantId: selected.id, quantity: qty });
      if (added) show(t('product.added', { name }));
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  if (state.loading) {
    return <ProductPageSkeleton />;
  }

  if (!product) {
    return (
      <main className="mx-auto w-full max-w-[1280px] px-5 py-16 max-[560px]:px-3.5">
        <div className="mx-auto max-w-[520px] rounded-lg border border-line bg-surface p-7 text-center shadow-2">
          <h1 className="text-[20px] font-extrabold">{t('product.notFoundTitle')}</h1>
          <p className="mt-2 text-[14px] text-muted">
            {t('product.notFoundBody')}
          </p>
          <button
            type="button"
            onClick={onBack}
            className="mt-5 inline-flex min-h-[42px] items-center justify-center gap-2 rounded-pill bg-gold px-6 font-head text-[14px] font-extrabold text-ink transition-all duration-200 hover:bg-gold-strong hover:shadow-gold active:scale-[0.98]"
          >
            <ArrowRight className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            {t('product.backToResults')}
          </button>
        </div>
      </main>
    );
  }

  const images = product.images.length
    ? product.images
    : ['https://res.cloudinary.com/yjarka40/image/upload/dokkan/img/p-headphones.jpg'];
  const storeName = nameOf(product.store) || t('product.storeFallback');

  return (
    <main className="pb-2">
      <div className="mx-auto w-full max-w-[1280px] px-5 pt-5 max-[560px]:px-3.5">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-[12.5px] text-muted">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 rounded-pill border border-line bg-surface px-2.5 py-1 text-[12.5px] font-bold text-body transition-all duration-200 hover:-translate-y-px hover:border-line-strong"
          >
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
            {t('product.back')}
          </button>
          <span className="mx-1 h-3 w-px bg-line" aria-hidden="true" />
          <a
            href="/"
            onClick={(event) => {
              event.preventDefault();
              onHome();
            }}
            className="hover:text-link-text"
          >
            {t('product.home')}
          </a>
          <span aria-hidden="true">/</span>
          <button
            type="button"
            onClick={() => onPickCategory(product.cat)}
            className="hover:text-link-text"
          >
            {nameOf(product.catName) || product.catLabel}
          </button>
          <span aria-hidden="true">/</span>
          <span className="clamp-1 max-w-[46ch] text-body">
            {nameOf(product.name) || product.title}
          </span>
        </div>
      </div>

      <div className="mx-auto mt-4 grid w-full max-w-[1280px] items-start gap-8 px-5 max-[900px]:gap-6 max-[560px]:px-3.5 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        {/* ---- gallery ---- */}
        <Reveal className="min-w-0">
          <div className="overflow-hidden rounded-lg border border-line bg-surface p-3 shadow-2">
            <div className="relative aspect-square overflow-hidden rounded-md bg-surface2">
              <img
                key={images[activeImage]}
                src={imageUrl(images[activeImage], 'hero')}
                srcSet={imageSrcSet(images[activeImage], 'hero')}
                sizes="(max-width: 900px) 92vw, 560px"
                alt={nameOf(product.name) || product.title}
                width={820}
                height={820}
                className="h-full w-full object-cover"
              />
              {off ? (
                <Badge kind="crimson" className="pointer-events-none absolute start-3 top-3">
                  {t('product.discount', { off })}
                </Badge>
              ) : null}
            </div>

            {images.length > 1 ? (
              <ul className="no-scrollbar fade-x mt-3 flex flex-wrap gap-2 overflow-x-auto max-[560px]:overflow-visible">
                {images.map((src, index) => (
                  <li key={src + index}>
                    <button
                      type="button"
                      onClick={() => setActiveImage(index)}
                      aria-label={t('product.imageAlt', { n: index + 1 })}
                      aria-pressed={index === activeImage}
                      className={cn(
                        'h-16 w-16 overflow-hidden rounded-sm border-2 bg-surface2 transition-all duration-200',
                        index === activeImage
                          ? 'border-gold'
                          : 'border-line hover:border-line-strong',
                      )}
                    >
                      <img
                        src={imageUrl(src, 'thumb')}
                        srcSet={imageSrcSet(src, 'thumb')}
                        sizes="64px"
                        alt=""
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover"
                      />
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </Reveal>

        {/* ---- the buy column ---- */}
        <Reveal delay={1} className="flex min-w-0 flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onPickCategory(product.cat)}
              className="rounded-pill bg-link-tint px-2.5 py-0.5 font-head text-[11.5px] font-extrabold text-link-deep transition-transform duration-200 hover:-translate-y-px"
            >
              {nameOf(product.catName) || product.catLabel}
            </button>
          </div>

          <h1 className="text-[28px] font-extrabold leading-[1.35] max-[900px]:text-[23px] max-[560px]:text-[21px]">
            {nameOf(product.name) || product.title}
          </h1>

          {product.rating ? (
            <p className="flex items-center gap-1.5 text-[13px] text-muted">
              <Stars rating={product.rating} />
              <b className="font-extrabold text-body">{product.rating.toFixed(1)}</b>
              <span>({t('product.reviews', { n: toDigits(Number(product.reviews || 0)) })})</span>
            </p>
          ) : null}

          <div className="flex flex-wrap items-baseline gap-2.5">
            <Money
              value={price}
              className="font-head text-[30px] font-extrabold text-body max-[560px]:text-[26px]"
            />
            {off ? (
              <>
                <span className="text-[15px] text-muted line-through">{toDigits(Number(old))}</span>
                <Badge kind="crimson">{t('product.save', { off })}</Badge>
              </>
            ) : null}
          </div>

          <p
            className={cn(
              'inline-flex items-center gap-2 text-[13.5px] font-bold',
              available ? 'text-link-text' : 'text-danger',
            )}
          >
            <span
              className={cn('h-2 w-2 rounded-full', available ? 'bg-link-text' : 'bg-danger')}
              aria-hidden="true"
            />
            {available ? t('product.inStock') : t('product.outOfStock')}
          </p>

          {product.description ? (
            <p className="max-w-[62ch] text-[14px] leading-[1.85] text-muted">
              {product.description}
            </p>
          ) : null}

          {selectable.length > 1 ? (
            <div>
              <p className="mb-2 font-head text-[12px] font-extrabold text-muted">
                {t('product.variants')}
                {selected && selected.label ? ' — ' + selected.label : ''}
              </p>
              <ul className="flex flex-wrap gap-2">
                {selectable.map((variant) => (
                  <li key={variant.id}>
                    <button
                      type="button"
                      onClick={() => setVariantId(variant.id)}
                      aria-pressed={selected && selected.id === variant.id}
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-pill border px-3 py-1.5 text-[13px] font-bold transition-all duration-200 ease-out-soft',
                        selected && selected.id === variant.id
                          ? 'border-chip-on bg-chip-on text-chip-on-text'
                          : 'border-line bg-chip text-muted hover:-translate-y-px hover:border-line-strong hover:text-body',
                        !variant.inStock && 'line-through opacity-60',
                      )}
                    >
                      {selected && selected.id === variant.id ? (
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : null}
                      {variant.label || variant.sku}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="flex flex-wrap items-stretch gap-2.5">
            <div
              role="group"
              aria-label={t('product.quantity')}
              className="flex items-center rounded-pill border border-line bg-surface2 p-1"
            >
              <button
                type="button"
                onClick={() => setQty((value) => Math.max(1, value - 1))}
                aria-label={t('product.decrease')}
                className="grid h-9 w-9 place-items-center rounded-full text-body transition-colors duration-200 hover:bg-surface"
              >
                <Minus className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
              </button>
              <span
                aria-live="polite"
                className="w-8 text-center font-head text-[15px] font-extrabold tabular-nums"
              >
                {qty}
              </span>
              <button
                type="button"
                onClick={() => setQty((value) => Math.min(MAX_QTY, value + 1))}
                aria-label={t('product.increase')}
                className="grid h-9 w-9 place-items-center rounded-full text-body transition-colors duration-200 hover:bg-surface"
              >
                <Plus className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
              </button>
            </div>

            <button
              type="button"
              onClick={toggleCart}
              disabled={!available || busy}
              aria-pressed={Boolean(line)}
              aria-label={
                line
                  ? t('product.inCartLabel', { name: nameOf(product.name) || product.title })
                  : undefined
              }
              className={cn(
                'inline-flex min-h-[46px] min-w-[150px] flex-1 items-center justify-center gap-2 rounded-pill px-6 font-head text-[15px] font-extrabold transition-all duration-200 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-55 disabled:hover:shadow-none',
                line
                  ? 'border-[1.5px] border-link bg-link-tint text-link-deep hover:bg-link-tint/70'
                  : 'bg-gold text-ink hover:bg-gold-strong hover:shadow-gold',
              )}
            >
              {line ? (
                <Check className="h-[18px] w-[18px]" strokeWidth={2.4} aria-hidden="true" />
              ) : (
                <ShoppingCart className="h-[18px] w-[18px]" strokeWidth={1.9} aria-hidden="true" />
              )}
              {line ? t('product.inCart') : t('product.addToCart')}
            </button>

            <button
              type="button"
              onClick={() => show(t('product.addedWishlist'))}
              aria-label={t('product.addWishlist')}
              className="grid h-[46px] w-[46px] place-items-center rounded-pill border border-line text-muted transition-all duration-200 hover:border-line-strong hover:text-danger"
            >
              <Heart className="h-[18px] w-[18px]" strokeWidth={1.8} aria-hidden="true" />
            </button>
          </div>

          <div className="flex items-center gap-3 rounded-md border border-line bg-surface2 p-3.5">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-chip text-gold-deep">
              <Store className="h-[18px] w-[18px]" strokeWidth={1.8} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-[11.5px] font-bold text-muted">{t('product.soldBy')}</p>
              <p className="truncate font-head text-[15px] font-extrabold text-body">{storeName}</p>
            </div>
            <button
              type="button"
              onClick={askSeller}
              disabled={asking || !product.storeSlug}
              className="ms-auto inline-flex shrink-0 items-center gap-1.5 rounded-pill border border-line px-3 py-1.5 text-[12px] font-extrabold text-body transition-colors hover:border-line-strong hover:bg-surface disabled:opacity-60"
            >
              <MessageCircle className="h-4 w-4" strokeWidth={1.9} aria-hidden="true" />
              {t('product.messageSeller')}
            </button>
          </div>

          <ul className="grid gap-2 xl:grid-cols-3">
            {promisesFor(t).map((promise) => (
              <li key={promise.title} className="rounded-md border border-line bg-surface p-3">
                <span className="mb-1.5 flex items-center gap-1.5 font-head text-[12.5px] font-extrabold text-body">
                  <promise.icon
                    className="h-4 w-4 text-gold-deep"
                    strokeWidth={1.8}
                    aria-hidden="true"
                  />
                  {promise.title}
                </span>
                <span className="text-[11.5px] leading-relaxed text-muted">{promise.note}</span>
              </li>
            ))}
          </ul>
        </Reveal>
      </div>

      {similar.length ? (
        <section
          aria-labelledby="similar-title"
          className="mx-auto mt-10 w-full max-w-[1280px] px-5 max-[560px]:px-3.5"
        >
          <h2
            id="similar-title"
            className="mb-3.5 text-[20px] font-extrabold max-[760px]:text-[18px]"
          >
            {t('product.similar')}
          </h2>
          <ul className="grid grid-cols-5 gap-3.5 max-[1400px]:grid-cols-4 max-[1180px]:grid-cols-3 max-[760px]:grid-cols-2 max-[760px]:gap-3 max-[560px]:gap-2.5">
            {similar.map((item, index) => (
              <li key={item.id}>
                <ProductCard product={item} index={index} onOpen={onOpen} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </main>
  );
}
