import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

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

const CartContext = createContext(null);

/** The server's own codes, said the way a buyer would say them. */
const MESSAGES = {
  OUT_OF_STOCK: 'الكمية دي مش متاحة. قلّلها وجرّب تاني.',
  PRODUCT_UNAVAILABLE: 'الحاجة دي مش متاحة للشراء دلوقتي.',
  NOT_FOUND: 'السطر ده مش في العربة.',
  CART_EMPTY: 'العربة فاضية.',
  NETWORK: 'مش قادرين نوصل بالسيرفر. جرّب تاني.',
  TIMEOUT: 'السيرفر اتأخر في الرد. جرّب تاني.',
};

function messageFor(error) {
  if (error && MESSAGES[error.code]) return MESSAGES[error.code];
  if (error && error.status === 422 && error.details && error.details.length) {
    return error.details[0].message;
  }

  return (error && error.message) || 'حصلت مشكلة. جرّب تاني.';
}

/**
 * The cart is the server's, not the browser's.
 *
 * The cart holds references and quantities, and every price and stock count is
 * read by the API when the drawer opens: a cart left open for a week cannot
 * promise an old price or a unit that is gone. There is no copy of a price in
 * this file, and no client-side cap on a line — the stock says what is left,
 * and the API says no when it is not enough.
 */
export function CartProvider({ children }) {
  const { isSignedIn } = useAuth();
  const { show } = useToast();
  const [cart, setCart] = useState(EMPTY_CART);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState(null);
  const [isOpen, setIsOpen] = useState(false);
  const [pulseKey, setPulseKey] = useState(0);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const refresh = useCallback(async () => {
    if (!isSignedIn) {
      setCart(EMPTY_CART);
      setError(null);
      return;
    }

    setLoading(true);
    try {
      const next = await loadCart();
      if (!alive.current) return;
      setCart(next);
      setError(null);
    } catch (failure) {
      // A cart that will not load is not an empty cart: the lines already on
      // screen stay, and the drawer says the refresh failed.
      if (alive.current) setError(messageFor(failure));
    } finally {
      if (alive.current) setLoading(false);
    }
  }, [isSignedIn]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  /** One line changes at a time: the stepper disables itself, not the drawer. */
  const change = useCallback(
    async (itemId, action) => {
      setBusyId(itemId);
      try {
        const next = await action();
        if (alive.current) {
          setCart(next);
          setError(null);
        }
        return true;
      } catch (failure) {
        show(messageFor(failure));
        return false;
      } finally {
        if (alive.current) setBusyId(null);
      }
    },
    [show],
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
        if (alive.current) {
          setCart(next);
          setError(null);
          setPulseKey((key) => key + 1);
        }
        return true;
      } catch (failure) {
        show(messageFor(failure));
        return false;
      } finally {
        if (alive.current) setAdding(false);
      }
    },
    [isSignedIn, show],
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
      const next = await clearCart();
      if (alive.current) {
        setCart(next);
        setError(null);
      }
    } catch (failure) {
      show(messageFor(failure));
    } finally {
      if (alive.current) setBusyId(null);
    }
  }, [show]);

  /** The API emptied the cart when the order was placed; this is the same fact. */
  const reset = useCallback(() => setCart(EMPTY_CART), []);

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
      loading,
      busyId,
      adding,
      error,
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
      loading,
      busyId,
      adding,
      error,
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
