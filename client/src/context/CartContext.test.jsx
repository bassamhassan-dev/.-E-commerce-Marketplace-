import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../api/orders', () => ({
  addToCart: vi.fn(),
  clearCart: vi.fn(),
  loadCart: vi.fn(),
  removeCartLine: vi.fn(),
  updateCartLine: vi.fn(),
}));
vi.mock('./AuthContext', () => ({ useAuth: vi.fn() }));
vi.mock('./ToastContext', () => ({ useToast: vi.fn() }));
vi.mock('../lib/router', () => ({ navigate: vi.fn(), currentUrl: () => '/p/1?a=b' }));

const orders = await import('../api/orders');
const { useAuth } = await import('./AuthContext');
const { useToast } = await import('./ToastContext');
const { navigate } = await import('../lib/router');
const { ApiError } = await import('../lib/api');
const { CartProvider, useCart } = await import('./CartContext');

const cartOf = (itemCount, amount = itemCount * 100) => ({
  items: Array.from({ length: itemCount }, (_, i) => ({ id: `l${i}` })),
  summary: { itemCount, lineCount: itemCount, storeCount: 1, subtotal: { amount, currency: 'EGP' }, hasProblems: false },
});

const show = vi.fn();

function mount({ signedIn = true } = {}) {
  useAuth.mockReturnValue({ isSignedIn: signedIn });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }) => (
    <QueryClientProvider client={client}>
      <CartProvider>{children}</CartProvider>
    </QueryClientProvider>
  );

  return renderHook(() => useCart(), { wrapper });
}

beforeEach(() => {
  vi.resetAllMocks();
  useToast.mockReturnValue({ show });
  orders.loadCart.mockResolvedValue(cartOf(0));
});

describe('the cart', () => {
  it('is empty and never asks the server for a visitor', async () => {
    const { result } = mount({ signedIn: false });

    expect(result.current.count).toBe(0);
    expect(result.current.items).toEqual([]);
    expect(orders.loadCart).not.toHaveBeenCalled();
  });

  it('reads the signed-in buyer\'s cart from the server', async () => {
    orders.loadCart.mockResolvedValue(cartOf(2, 450));

    const { result } = mount();

    await waitFor(() => expect(result.current.count).toBe(2));
    expect(result.current.subtotal).toEqual({ amount: 450, currency: 'EGP' });
  });

  it('sends a visitor to sign in, and back, instead of adding', async () => {
    const { result } = mount({ signedIn: false });

    let added;
    await act(async () => {
      added = await result.current.add({ productId: 'p1', variantId: 'v1' });
    });

    expect(added).toBe(false);
    expect(orders.addToCart).not.toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith('/signin?next=' + encodeURIComponent('/p/1?a=b'));
    expect(show).toHaveBeenCalled();
  });

  it('adds one by default, takes the cart the server answers with, and pulses the header', async () => {
    orders.addToCart.mockResolvedValue(cartOf(1));
    const { result } = mount();
    await waitFor(() => expect(orders.loadCart).toHaveBeenCalled());
    const pulse = result.current.pulseKey;

    await act(async () => {
      await result.current.add({ productId: 'p1', variantId: 'v1' });
    });

    expect(orders.addToCart).toHaveBeenCalledWith({ productId: 'p1', variantId: 'v1', quantity: 1 });
    expect(result.current.count).toBe(1);
    expect(result.current.pulseKey).toBe(pulse + 1);
    expect(result.current.adding).toBe(false);
  });

  it.each([
    ['OUT_OF_STOCK', 'الكمية دي مش متاحة'],
    ['NETWORK', 'مش قادرين نوصل بالسيرفر'],
    ['WHATEVER', 'حصلت مشكلة'],
  ])('says %s in Arabic and leaves the cart alone when an add is refused', async (code, words) => {
    orders.addToCart.mockRejectedValue(new ApiError('English from the API', { status: 409, code }));
    const { result } = mount();

    let added;
    await act(async () => {
      added = await result.current.add({ productId: 'p1', variantId: 'v1', quantity: 5 });
    });

    expect(added).toBe(false);
    expect(show).toHaveBeenCalledWith(expect.stringContaining(words));
    expect(show).not.toHaveBeenCalledWith(expect.stringContaining('English'));
    expect(result.current.pulseKey).toBe(0);
  });

  it('removes the line when the quantity drops below one, otherwise updates it', async () => {
    orders.updateCartLine.mockResolvedValue(cartOf(1));
    orders.removeCartLine.mockResolvedValue(cartOf(0));
    const { result } = mount();

    await act(async () => {
      await result.current.setQty('l0', 3);
    });
    expect(orders.updateCartLine).toHaveBeenCalledWith('l0', 3);

    await act(async () => {
      await result.current.setQty('l0', 0);
    });
    expect(orders.removeCartLine).toHaveBeenCalledWith('l0');
    expect(result.current.count).toBe(0);
  });

  it('reports a failed change and frees the line again', async () => {
    orders.removeCartLine.mockRejectedValue(new ApiError('x', { status: 404, code: 'NOT_FOUND' }));
    const { result } = mount();

    let ok;
    await act(async () => {
      ok = await result.current.remove('l0');
    });

    expect(ok).toBe(false);
    expect(show).toHaveBeenCalledWith(expect.stringContaining('مش في العربة'));
    expect(result.current.busyId).toBeNull();
  });

  it('clears the cart, and resets it locally after an order', async () => {
    orders.loadCart.mockResolvedValue(cartOf(3));
    orders.clearCart.mockResolvedValue(cartOf(0));
    const { result } = mount();
    await waitFor(() => expect(result.current.count).toBe(3));

    await act(async () => {
      await result.current.clear();
    });
    expect(result.current.count).toBe(0);

    orders.addToCart.mockResolvedValue(cartOf(2));
    await act(async () => {
      await result.current.add({ productId: 'p', variantId: 'v' });
    });
    expect(result.current.count).toBe(2);
    act(() => result.current.reset());
    await waitFor(() => expect(result.current.count).toBe(0));
  });

  it('opens and closes the drawer', () => {
    const { result } = mount();

    act(() => result.current.open());
    expect(result.current.isOpen).toBe(true);
    act(() => result.current.close());
    expect(result.current.isOpen).toBe(false);
  });

  it('refuses to be used outside its provider', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => renderHook(() => useCart())).toThrow(/CartProvider/);
    spy.mockRestore();
  });
});
