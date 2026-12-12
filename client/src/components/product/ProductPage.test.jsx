import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../api/catalog', () => ({ loadGrid: vi.fn(), loadProduct: vi.fn() }));
vi.mock('../../api/chat', () => ({ startConversation: vi.fn() }));
vi.mock('../../lib/router', () => ({
  currentUrl: () => '/product/shoe',
  messagesPath: (id) => `/messages/${id}`,
  navigate: vi.fn(),
}));
const add = vi.fn();
const remove = vi.fn();
vi.mock('../../context/CartContext', () => ({
  lineFor: (items, productId, variantId) =>
    (items || []).find((item) => item.productId === productId && item.variantId === variantId) || null,
  useCart: () => ({ add, remove, items: [] }),
}));
vi.mock('../../context/AuthContext', () => ({ useAuth: vi.fn() }));
const show = vi.fn();
vi.mock('../../context/ToastContext', () => ({ useToast: () => ({ show }) }));
vi.mock('../Reveal', () => ({ Reveal: ({ children }) => <div>{children}</div> }));
vi.mock('../home/ProductCard', () => ({ ProductCard: ({ product, onOpen }) => <button type="button" onClick={() => onOpen(product.slug)}>card:{product.title}</button> }));

const catalog = await import('../../api/catalog');
const { startConversation } = await import('../../api/chat');
const { navigate } = await import('../../lib/router');
const { useAuth } = await import('../../context/AuthContext');
const { copyFor } = await import('../../lib/copy');
const { toDigits } = await import('../../lib/format');
const { ProductPage } = await import('./ProductPage');

const ar = (key, vars) => copyFor('ar', key, vars);
const PRODUCT = (over = {}) => ({
  id: 'p1',
  slug: 'shoe',
  title: 'حذاء',
  name: { ar: 'حذاء' },
  cat: 'fashion',
  catLabel: 'أزياء',
  store: { ar: 'النور' },
  storeSlug: 'nour',
  description: 'وصف الحذاء',
  images: ['a.jpg', 'b.jpg'],
  price: 250,
  old: 500,
  inStock: true,
  variants: [
    { id: 'v1', sku: 'S1', label: 'أحمر', price: 250, old: 500, inStock: true, isActive: true },
    { id: 'v2', sku: 'S2', label: 'أزرق', price: 300, old: null, inStock: false, isActive: true },
    { id: 'v3', sku: 'S3', label: 'قديم', price: 100, old: null, inStock: true, isActive: false },
  ],
  ...over,
});

const props = (over = {}) => ({ slug: 'shoe', onOpen: vi.fn(), onBack: vi.fn(), onHome: vi.fn(), onPickCategory: vi.fn(), ...over });

beforeEach(() => {
  vi.clearAllMocks();
  useAuth.mockReturnValue({ isSignedIn: true });
  catalog.loadGrid.mockResolvedValue({ items: [] });
  catalog.loadProduct.mockResolvedValue({ product: PRODUCT(), source: 'api', error: null });
});

describe('the product page', () => {
  it('shows the name, the price, the discount and the description the API sent', async () => {
    render(<ProductPage {...props()} />);

    expect(await screen.findByRole('heading', { name: 'حذاء' })).toBeTruthy();
    expect(screen.getByText('وصف الحذاء')).toBeTruthy();
    expect(screen.getByText(toDigits(250))).toBeTruthy();
    expect(screen.getByText(toDigits(500))).toBeTruthy();
    expect(screen.getByText(ar('product.discount', { off: 50 }))).toBeTruthy();
  });

  it('offers the options that are still sold, and the price follows the pick', async () => {
    const user = userEvent.setup();
    render(<ProductPage {...props()} />);
    await screen.findByRole('heading', { name: 'حذاء' });

    expect(screen.queryByRole('button', { name: /قديم/ })).toBeNull();
    await user.click(screen.getByRole('button', { name: /أزرق/ }));

    expect(screen.getByText(toDigits(300))).toBeTruthy();
    expect(screen.getByText(ar('product.outOfStock'))).toBeTruthy();
  });

  it('cannot add a product that is out of stock', async () => {
    catalog.loadProduct.mockResolvedValue({ product: PRODUCT({ inStock: false, variants: [] }), source: 'api', error: null });
    render(<ProductPage {...props()} />);
    await screen.findByRole('heading', { name: 'حذاء' });

    const buy = screen.getByRole('button', { name: new RegExp(ar('product.addToCart')) });
    expect(buy.disabled).toBe(true);
    expect(screen.getByText(ar('product.outOfStock'))).toBeTruthy();
  });

  it('adds the chosen option at the quantity asked for, and says so', async () => {
    const user = userEvent.setup();
    add.mockResolvedValue(true);
    render(<ProductPage {...props()} />);
    await screen.findByRole('heading', { name: 'حذاء' });

    await user.click(screen.getByRole('button', { name: ar('product.increase') }));
    await user.click(screen.getByRole('button', { name: new RegExp(ar('product.addToCart')) }));

    expect(add).toHaveBeenCalledWith({ productId: 'p1', variantId: 'v1', quantity: 2 });
    expect(show).toHaveBeenCalledWith(ar('product.added', { name: 'حذاء' }));
  });

  it('never goes below one', async () => {
    const user = userEvent.setup();
    render(<ProductPage {...props()} />);
    await screen.findByRole('heading', { name: 'حذاء' });

    await user.click(screen.getByRole('button', { name: ar('product.decrease') }));

    expect(screen.getByText('1')).toBeTruthy();
  });

  it('opens the shop thread', async () => {
    const user = userEvent.setup();
    startConversation.mockResolvedValue({ id: 'c7' });
    render(<ProductPage {...props()} />);
    await screen.findByRole('heading', { name: 'حذاء' });

    await user.click(screen.getByRole('button', { name: new RegExp(ar('product.messageSeller')) }));

    expect(startConversation).toHaveBeenCalledWith({ storeSlug: 'nour' });
    expect(navigate).toHaveBeenCalledWith('/messages/c7');
  });

  it('asks a visitor to sign in before the shop hears from them', async () => {
    const user = userEvent.setup();
    useAuth.mockReturnValue({ isSignedIn: false });
    render(<ProductPage {...props()} />);
    await screen.findByRole('heading', { name: 'حذاء' });

    await user.click(screen.getByRole('button', { name: new RegExp(ar('product.messageSeller')) }));

    expect(startConversation).not.toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith('/signin?next=' + encodeURIComponent('/product/shoe'));
  });

  it('says a question could not be sent, in the app\'s words', async () => {
    const user = userEvent.setup();
    startConversation.mockRejectedValue({});
    render(<ProductPage {...props()} />);
    await screen.findByRole('heading', { name: 'حذاء' });

    await user.click(screen.getByRole('button', { name: new RegExp(ar('product.messageSeller')) }));

    await waitFor(() => expect(show).toHaveBeenCalledWith(ar('product.chatFailed')));
  });

  it('walks the gallery and the crumbs', async () => {
    const user = userEvent.setup();
    const p = props();
    render(<ProductPage {...p} />);
    await screen.findByRole('heading', { name: 'حذاء' });

    await user.click(screen.getByRole('button', { name: ar('product.imageAlt', { n: 2 }) }));
    expect(screen.getByRole('button', { name: ar('product.imageAlt', { n: 2 }) }).getAttribute('aria-pressed')).toBe('true');

    await user.click(screen.getAllByRole('button', { name: 'أزياء' })[0]);
    expect(p.onPickCategory).toHaveBeenCalledWith('fashion');

    await user.click(screen.getByRole('link', { name: ar('product.home') }));
    expect(p.onHome).toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: ar('product.back') }));
    expect(p.onBack).toHaveBeenCalled();
  });

  it('offers the closest products, and opens one', async () => {
    const user = userEvent.setup();
    catalog.loadGrid.mockResolvedValue({
      items: [
        { id: 'x1', slug: 's1', title: 'قريب', cat: 'fashion' },
        { id: 'x2', slug: 's2', title: 'بعيد', cat: 'home' },
        { id: 'p1', slug: 'shoe', title: 'حذاء', cat: 'fashion' },
      ],
    });
    const p = props();
    render(<ProductPage {...p} />);

    expect(await screen.findByText('card:قريب')).toBeTruthy();
    expect(screen.getByText('card:بعيد')).toBeTruthy();
    expect(screen.queryByText('card:حذاء')).toBeNull();
    await user.click(screen.getByText('card:قريب'));
    expect(p.onOpen).toHaveBeenCalledWith('s1');
  });

  it('says the product does not exist, with the way back', async () => {
    const user = userEvent.setup();
    catalog.loadProduct.mockResolvedValue({ product: null, source: null, error: 'x' });
    const p = props();
    render(<ProductPage {...p} />);

    expect(await screen.findByText(ar('product.notFoundTitle'))).toBeTruthy();
    await user.click(screen.getByRole('button', { name: ar('product.backToResults') }));
    expect(p.onBack).toHaveBeenCalled();
  });

  it('shows a rating only when the API sent one', async () => {
    catalog.loadProduct.mockResolvedValue({ product: PRODUCT({ rating: 4.5, reviews: 12 }), source: 'api', error: null });
    render(<ProductPage {...props()} />);
    await screen.findByRole('heading', { name: 'حذاء' });

    expect(screen.getByText(new RegExp(ar('product.reviews', { n: toDigits(12) }).replace(/[()]/g, '\\$&')))).toBeTruthy();
  });
});
