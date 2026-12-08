import { Minus, Plus, ShoppingCart, Trash2 } from 'lucide-react';

import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { useCopy } from '../lib/copy';
import { moneyFromMinor, nameOf } from '../lib/format';
import { navigate } from '../lib/router';
import { cn } from '../lib/utils';
import { Button } from './ui/button';
import { Sheet, SheetCloseButton, SheetTitle } from './ui/sheet';
import { Toast } from './ui/toast';
import { imageUrl } from '../lib/image';

/**
 * The cart drawer.
 *
 * Every number here comes from the API: the unit price, the line total, the
 * stock left. A line that can no longer be bought stays visible with its
 * reason instead of disappearing, and the checkout button waits until there is
 * nothing left to fix.
 */
export function CartDrawer() {
  const t = useCopy();
  const {
    items,
    count,
    subtotal,
    hasProblems,
    loading,
    busyId,
    error,
    isOpen,
    close,
    setQty,
    remove,
    refresh,
    isSignedIn,
  } = useCart();

  /* The page's own toast stands down while this drawer is open, so the line a
     cart action produces lands here, above the checkout row it is about. */
  const { message } = useToast();

  const goToCheckout = () => {
    close();
    navigate('/checkout');
  };

  return (
    <Sheet open={isOpen} onOpenChange={(next) => (next ? null : close())}>
      <header className="flex items-center justify-between border-b border-line px-[18px] py-4">
        <SheetTitle className="flex items-center gap-2 text-lg font-extrabold">
          {t('cart.title')}
          <span className="grid h-6 min-w-6 place-items-center rounded-pill bg-gold px-[7px] text-xs font-extrabold text-ink">
            {count}
          </span>
        </SheetTitle>
        <SheetCloseButton aria-label={t('cart.close')} />
      </header>

      <div className="flex-1 overflow-y-auto px-[18px] pb-[18px] pt-2">
        {error ? (
          <div
            role="alert"
            className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-sm border border-line bg-danger-tint px-3 py-2.5 text-[12.5px] font-bold text-danger"
          >
            <span>{error}</span>
            <button type="button" onClick={refresh} className="underline">
              {t('cart.retry')}
            </button>
          </div>
        ) : null}

        {items.length ? (
          <ul>
            {items.map((line) => {
              const busy = busyId === line.id;
              const atStock = line.stockLeft != null && line.quantity >= line.stockLeft;

              return (
                <li
                  key={line.id}
                  className={cn(
                    'grid grid-cols-[64px_minmax(0,1fr)_82px] gap-2.5 border-b border-line py-3.5',
                    busy && 'opacity-60',
                  )}
                >
                  <img
                    src={imageUrl(line.image, 'thumb')}
                    alt=""
                    width={64}
                    height={64}
                    loading="lazy"
                    className="h-16 w-16 rounded-sm bg-surface2 object-cover"
                  />
                  <div className="flex min-w-0 flex-col gap-[7px] pe-1">
                    <p className="clamp-2 text-[13px] font-bold leading-[1.4]">
                      {nameOf(line.name) || t('cart.itemFallback')}
                    </p>
                    {line.store ? (
                      <p className="truncate text-[11.5px] text-muted">{line.store.name}</p>
                    ) : null}
                    <p className="truncate text-[12.5px] text-muted">
                      {moneyFromMinor(line.unitPrice)}
                    </p>

                    {line.sellable ? (
                      <div className="inline-flex items-center gap-0.5 self-start rounded-pill border border-line p-0.5">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => setQty(line.id, line.quantity - 1)}
                          aria-label={t('cart.decrease')}
                          className="grid h-[26px] w-[26px] place-items-center rounded-full transition-colors hover:bg-surface2 disabled:opacity-40"
                        >
                          <Minus className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                        </button>
                        <span className="min-w-[22px] text-center text-[13px] font-extrabold">
                          {line.quantity}
                        </span>
                        <button
                          type="button"
                          disabled={busy || atStock}
                          onClick={() => setQty(line.id, line.quantity + 1)}
                          aria-label={t('cart.increase')}
                          title={atStock ? t('cart.stockLeft') : undefined}
                          className="grid h-[26px] w-[26px] place-items-center rounded-full transition-colors hover:bg-surface2 disabled:opacity-40"
                        >
                          <Plus className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                        </button>
                      </div>
                    ) : null}

                    {line.problem ? (
                      <p className="text-[11.5px] font-bold text-danger">{line.problem}</p>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 flex-col items-end justify-between gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => remove(line.id)}
                      aria-label={t('cart.remove')}
                      className="text-muted transition-colors hover:text-danger disabled:opacity-40"
                    >
                      <Trash2 className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
                    </button>
                    <span className="font-head text-sm font-extrabold">
                      {moneyFromMinor(line.lineTotal)}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : loading ? (
          <p className="px-5 py-[60px] text-center text-[13px] text-muted">{t('cart.loading')}</p>
        ) : (
          <div className="flex flex-col items-center gap-2 px-5 py-[60px] text-center text-muted">
            <ShoppingCart
              className="h-[46px] w-[46px] text-line-strong"
              strokeWidth={1.4}
              aria-hidden="true"
            />
            <p className="font-head text-base font-extrabold text-body">
              {isSignedIn ? t('cart.emptySignedIn') : t('cart.emptySignedOut')}
            </p>
            <span className="text-[13px]">{t('cart.emptyHint')}</span>
            <Button
              variant="outline"
              className="mt-2"
              onClick={() => {
                close();
                const grid = document.getElementById('grid');
                if (grid) grid.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
            >
              {t('cart.browse')}
            </Button>
          </div>
        )}
      </div>

      <Toast message={message} className="mx-[18px] mb-3 justify-center text-center" />

      {items.length ? (
        <footer className="border-t border-line bg-surface px-[18px] pb-5 pt-4">
          <div className="mb-1 flex items-center justify-between text-sm text-muted">
            <span>{t('cart.subtotal')}</span>
            <strong className="font-head text-xl text-body">{moneyFromMinor(subtotal)}</strong>
          </div>
          <p className="mb-3 text-[11.5px] leading-[1.6] text-muted">
            {t('cart.shippingNote')}
          </p>

          {hasProblems ? (
            <p className="mb-2 rounded-sm bg-danger-tint px-3 py-2 text-[12px] font-bold text-danger">
              {t('cart.blocked')}
            </p>
          ) : null}

          <Button
            block
            disabled={hasProblems || loading || Boolean(busyId)}
            onClick={isSignedIn ? goToCheckout : () => navigate('/signin?next=%2Fcheckout')}
          >
            {isSignedIn ? t('cart.checkout') : t('cart.signInToContinue')}
          </Button>
        </footer>
      ) : null}
    </Sheet>
  );
}
