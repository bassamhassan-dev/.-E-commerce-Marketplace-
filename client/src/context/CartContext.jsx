import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

const STORAGE_KEY = 'dokkan-cart-v1';
const MAX_QTY = 9;

const CartContext = createContext(null);

function readCart() {
  try {
    const raw = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || '[]');
    if (!Array.isArray(raw)) return [];
    return raw
      .filter((line) => line && line.id && line.title)
      .map((line) => ({ ...line, qty: Math.max(1, Math.min(MAX_QTY, Math.trunc(line.qty) || 1)) }));
  } catch {
    return [];
  }
}

/**
 * The cart is the only mutable store in the app. It keeps a snapshot of the
 * product it holds, so a line added from the API stays intact even if the API
 * later goes away or the catalogue is refetched.
 */
export function CartProvider({ children }) {
  const [items, setItems] = useState(readCart);
  const [isOpen, setIsOpen] = useState(false);
  const [pulseKey, setPulseKey] = useState(0);
  const skipPersist = useRef(true);

  useEffect(() => {
    if (skipPersist.current) {
      skipPersist.current = false;
      return;
    }
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      /* storage can be blocked; the cart still works for this visit */
    }
  }, [items]);

  const add = useCallback((product, qty = 1) => {
    setItems((current) => {
      const existing = current.find((line) => line.id === product.id);
      if (existing) {
        return current.map((line) =>
          line.id === product.id ? { ...line, qty: Math.min(MAX_QTY, line.qty + qty) } : line,
        );
      }
      return [
        ...current,
        {
          id: product.id,
          title: product.title,
          img: product.img,
          price: product.price,
          qty: Math.min(MAX_QTY, Math.max(1, qty)),
          live: Boolean(product.live),
        },
      ];
    });
    setPulseKey((key) => key + 1);
  }, []);

  const setQty = useCallback((id, qty) => {
    setItems((current) =>
      current.flatMap((line) => {
        if (line.id !== id) return [line];
        const next = Math.max(0, Math.min(MAX_QTY, qty));
        return next === 0 ? [] : [{ ...line, qty: next }];
      }),
    );
  }, []);

  const remove = useCallback((id) => {
    setItems((current) => current.filter((line) => line.id !== id));
  }, []);

  const clear = useCallback(() => setItems([]), []);
  const open = useCallback(() => setIsOpen(true), []);
  const close = useCallback(() => setIsOpen(false), []);

  const value = useMemo(() => {
    const count = items.reduce((total, line) => total + line.qty, 0);
    const total = items.reduce((sum, line) => sum + line.price * line.qty, 0);
    return { items, count, total, add, setQty, remove, clear, isOpen, open, close, pulseKey };
  }, [items, add, setQty, remove, clear, isOpen, open, close, pulseKey]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error('useCart must be used inside <CartProvider>');
  return context;
}

export const FREE_SHIPPING_THRESHOLD = 500;
