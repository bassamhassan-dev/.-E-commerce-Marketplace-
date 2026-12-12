import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { addToCart, clearCart, loadCart, removeCartLine, updateCartLine } from '../api/orders';
import { currentUrl, navigate } from '../lib/router';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';

const EMPTY_CART = {
  items: [],
  summary: {
    itemCount: 0,
    lineCount: 0,
    storeCount: 0,
    subtotal: { amount: 0, currency: 'EGP' },
    hasProblems: false,
  },
};

export const CART_KEY = ['cart'];

/**
 * The line a card or a product page is talking about, if the cart holds it.
 *
 * A card's button is one control in two states: "add" and "in the cart". The
 * line comes from the cart itself, so a line added on the product page, in
 * another tab or from the drawer reads as in-the-cart everywhere, and a click
 * that lands before the cart has been read cannot invent one.
 */
export function lineFor(items, productId, variantId) {
  if (!Array.isArray(items) || !productId || !variantId) return null;

  return (
    items.find(
      (item) =>
        String(item.productId) === String(productId) &&
        String(item.variantId) === String(variantId),
    ) ?? null
  );
}

const CartContext = createContext(null);

/** The server's own codes, said the way a buyer would say them. */
const MESSAGES = {
  OUT_OF_STOCK: 'الكمية دي مش متاحة. قلّلها وجرّب تاني.',
  PRODUCT_UNAVAILABLE: 'الحاجة دي مش متاحة للشراء دلوقتي.',
  NOT_FOUND: 'السطر ده مش في العربة.',
  CART_EMPTY: 'العربة فاضية.',
  VALIDATION_ERROR: 'مش قادرين نضيف الحاجة للعربة. جرّب تاني.',
  UNAUTHENTICATED: 'سجّل دخولك تاني عشان نكمل.',
  NETWORK: 'مش قادرين نوصل بالسيرفر. جرّب تاني.',
  RATE_LIMITED: 'محاولات كتير في وقت قصير. استنى شوية وجرّب تاني.',
  TIMEOUT: 'السيرفر اتأخر في الرد. جرّب تاني.',
};

function messageFor(error) {
  if (error && MESSAGES[error.code]) return MESSAGES[error.code];

  /* The API's own text is written for whoever calls it: "Required", "body.variantId",
     "Request validation failed". None of that is a sentence a shopper can act on,
     so an unmapped failure is said in Arabic like every other one. */
  return 'حصلت مشكلة. جرّب تاني.';
}

/**
 * The cart is the server's, not the browser's.
 *
 * The cart holds references and quantities, and every price and stock count is
 * read by the API when the drawer opens: a cart left open for a week cannot
 * promise an old price or a unit that is gone. There is no copy of a price in
 * this file, and no client-side cap on a line, the stock says what is left, and
 * the API says no when it is not enough.
 *
 * The row lives in the query cache. Every write answers with the whole cart, so
 * a change is `setQueryData` with that answer instead of a second read: one
 * request per click, and the drawer, the header count and the checkout screen
 * are all looking at the same row. What stays in this file is the part that is
 * not server state: which line is mid-request, whether the drawer is open, and
 * the pulse the header count gives when something is added.
 */
export function CartProvider({ children }) {
  const { isSignedIn } = useAuth();
  const { show } = useToast();
  const queryClient = useQueryClient();

  const {
    data: cart = EMPTY_CART,
    error: loadError,
    isFetching,
  } = useQuery({
    queryKey: CART_KEY,
    queryFn: loadCart,
    enabled: isSignedIn,
    placeholderData: EMPTY_CART,
    /* The placeholder is an empty cart, not a fetched one. With the shared
       minute of staleness it counted as fresh, so a signed-in shopper's cart
       was never asked for: the drawer only ever showed what a click had just
       put in the cache, and the checkout read it as empty. */
    staleTime: 0,
  });

  const [busyId, setBusyId] = useState(null);
  const [adding, setAdding] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [pulseKey, setPulseKey] = useState(0);

  const apply = useCallback((next) => queryClient.setQueryData(CART_KEY, next), [queryClient]);

  // There is no guest cart, so signing out leaves nothing behind for the next
  // account to find.
  useEffect(() => {
    if (!isSignedIn) apply(EMPTY_CART);
  }, [isSignedIn, apply]);

  const refresh = useCallback(
    () => queryClient.invalidateQueries({ queryKey: CART_KEY }),
    [queryClient],
  );

  /** One line changes at a time: the stepper disables itself, not the drawer. */
  const change = useCallback(
    async (itemId, action) => {
      setBusyId(itemId);
      try {
        const next = await action();
        apply(next);
        return true;
      } catch (failure) {
        show(messageFor(failure));
        return false;
      } finally {
        setBusyId(null);
      }
    },
    [apply, show],
  );

  const add = useCallback(
    async ({ productId, variantId, quantity = 1 }) => {
      // There is no guest checkout, so there is no guest cart: the lines have to
      // belong to an account from the first click.
      if (!isSignedIn) {
        show('سجّل دخولك الأول، والعربة هتفضل معاك بعد كده.');
        navigate('/signin?next=' + encodeURIComponent(currentUrl()));
        return false;
      }

      setAdding(true);
      try {
        const next = await addToCart({ productId, variantId, quantity });
        apply(next);
        setPulseKey((key) => key + 1);
        return true;
      } catch (failure) {
        show(messageFor(failure));
        return false;
      } finally {
        setAdding(false);
      }
    },
    [apply, isSignedIn, show],
  );

  const setQty = useCallback(
    (itemId, quantity) => {
      if (quantity < 1) return change(itemId, () => removeCartLine(itemId));

      return change(itemId, () => updateCartLine(itemId, quantity));
    },
    [change],
  );

  const remove = useCallback((itemId) => change(itemId, () => removeCartLine(itemId)), [change]);

  const clear = useCallback(async () => {
    setBusyId('cart');
    try {
      apply(await clearCart());
    } catch (failure) {
      show(messageFor(failure));
    } finally {
      setBusyId(null);
    }
  }, [apply, show]);

  /** The API emptied the cart when the order was placed; this is the same fact. */
  const reset = useCallback(() => apply(EMPTY_CART), [apply]);

  const open = useCallback(() => setIsOpen(true), []);
  const close = useCallback(() => setIsOpen(false), []);

  const value = useMemo(
    () => ({
      items: cart.items,
      summary: cart.summary,
      count: cart.summary.itemCount,
      subtotal: cart.summary.subtotal,
      storeCount: cart.summary.storeCount,
      hasProblems: cart.summary.hasProblems,
      loading: isFetching,
      busyId,
      adding,
      error: loadError ? messageFor(loadError) : null,
      isOpen,
      open,
      close,
      pulseKey,
      isSignedIn,
      add,
      setQty,
      remove,
      clear,
      reset,
      refresh,
    }),
    [
      cart,
      isFetching,
      loadError,
      busyId,
      adding,
      isOpen,
      open,
      close,
      pulseKey,
      isSignedIn,
      add,
      setQty,
      remove,
      clear,
      reset,
      refresh,
    ],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error('useCart must be used inside <CartProvider>');
  return context;
}
