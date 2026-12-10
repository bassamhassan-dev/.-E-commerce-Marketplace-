import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

let currentRoute = { name: 'home' };
vi.mock('./lib/router', async (importOriginal) => ({
  ...(await importOriginal()),
  useRoute: () => '/',
  matchRoute: () => currentRoute,
  navigate: vi.fn(),
}));
vi.mock('./api/catalog', () => ({
  loadBrandWindow: vi.fn(),
  loadGridUpTo: vi.fn(),
  loadPromos: vi.fn(),
  loadSections: vi.fn(),
  loadStreet: vi.fn(),
  loadStrip: vi.fn(),
}));
vi.mock('./lib/site-settings', async (importOriginal) => ({
  ...(await importOriginal()),
  useSiteSettings: vi.fn(),
}));
vi.mock('./context/CartContext', () => ({ useCart: () => ({ open: vi.fn(), isOpen: false }) }));
vi.mock('./context/ToastContext', () => ({ useToast: () => ({ message: '' }) }));

vi.mock('./components/layout/Header', () => ({ Header: () => <div>header</div> }));
vi.mock('./components/layout/Footer', () => ({ Footer: () => <div>footer</div> }));
vi.mock('./components/layout/TickerStrip', () => ({ TickerStrip: () => <div>ticker</div> }));
vi.mock('./components/home/HeroSlider', () => ({ HeroSlider: () => <div>hero</div> }));
vi.mock('./components/home/BestSellers', () => ({ BestSellers: () => <div>best sellers</div> }));
vi.mock('./components/home/ShelfSkeletons', () => ({ ShelfSkeletons: () => <div>shelves loading</div> }));
vi.mock('./components/home/SectionNotice', () => ({ SectionNotice: ({ message }) => <div>notice:{message}</div> }));
vi.mock('./components/home/CategoryTiles', () => ({ CategoryTiles: () => <div>category tiles</div> }));
vi.mock('./components/home/StoreCards', () => ({ StoreCards: () => <div>store cards</div> }));
vi.mock('./components/home/SectionRow', () => ({ SectionRow: ({ title }) => <div>shelf:{title}</div> }));
vi.mock('./components/home/BrandWindow', () => ({ BrandWindow: () => <div>brand window</div> }));
vi.mock('./components/home/BrandMoment', () => ({ BrandMoment: () => <div>brand moment</div> }));
vi.mock('./components/home/PromoSlider', () => ({ PromoSlider: () => <div>promo rail</div> }));
vi.mock('./components/home/TrustStrip', () => ({ TrustStrip: () => <div>trust</div> }));
vi.mock('./components/home/ProductGrid', () => ({ ProductGrid: ({ items }) => <div>grid:{items.length}</div> }));
vi.mock('./components/CartDrawer', () => ({ CartDrawer: () => <div>cart drawer</div> }));
vi.mock('./components/BrandBookDialog', () => ({ BrandBookDialog: ({ open }) => (open ? <div>brand book</div> : null) }));
vi.mock('./components/ui/toast', () => ({ Toast: () => null }));
vi.mock('./components/wishlist/WishlistPage', () => ({ WishlistPage: () => <div>wishlist page</div> }));
vi.mock('./components/product/ProductPage', () => ({ ProductPage: ({ slug }) => <div>product:{slug}</div> }));
vi.mock('./components/checkout/CheckoutPage', () => ({ CheckoutPage: () => <div>checkout page</div> }));
vi.mock('./components/auth/SignInPage', () => ({ SignInPage: ({ next }) => <div>signin next:{next}</div> }));
vi.mock('./components/chat/ChatPage', () => ({ ChatPage: ({ conversationId }) => <div>chat:{conversationId}</div> }));
vi.mock('./components/account/AccountScreen', () => ({ AccountScreen: () => <div>account page</div> }));
vi.mock('./components/orders/OrdersPage', () => ({ OrdersPage: () => <div>orders page</div> }));
vi.mock('./components/orders/OrderPage', () => ({ OrderPage: ({ orderId }) => <div>order:{orderId}</div> }));
vi.mock('./components/admin/AdminSurface', () => ({ AdminSurface: ({ route }) => <div>admin:{route.name}</div> }));
vi.mock('./components/seller/SellerSurface', () => ({ SellerSurface: ({ route }) => <div>seller:{route.name}</div> }));

const catalog = await import('./api/catalog');
const { useSiteSettings } = await import('./lib/site-settings');
const { navigate } = await import('./lib/router');
const { copyFor } = await import('./lib/copy');
const { apiAnswered, apiIsStarting } = await import('./lib/api-boot');
const { BRAND } = await import('./brand');
const App = (await import('./App')).default;

const ar = (key) => copyFor('ar', key);

function mount() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <App />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  apiAnswered();
  currentRoute = { name: 'home' };
  useSiteSettings.mockReturnValue({ sections: null });
  catalog.loadSections.mockResolvedValue([]);
  catalog.loadStrip.mockResolvedValue(null);
  catalog.loadStreet.mockResolvedValue([]);
  catalog.loadBrandWindow.mockResolvedValue(null);
  catalog.loadPromos.mockResolvedValue(null);
  catalog.loadGridUpTo.mockResolvedValue({ items: [], chips: [], source: 'api', total: 0, pages: 1 });
});

describe('which screen an address opens', () => {
  it.each([
    [{ name: 'admin-dashboard' }, 'admin:admin-dashboard'],
    [{ name: 'admin-orders' }, 'admin:admin-orders'],
    [{ name: 'seller-products' }, 'seller:seller-products'],
  ])('gives %j its own surface, with no storefront around it', async (route, expected) => {
    currentRoute = route;
    mount();

    // The surface is its own chunk, so it arrives a tick after the frame.
    expect(await screen.findByText(expected)).toBeTruthy();
    expect(screen.queryByText('header')).toBeNull();
    expect(screen.queryByText('footer')).toBeNull();
  });

  it.each([
    [{ name: 'wishlist' }, 'wishlist page'],
    [{ name: 'checkout' }, 'checkout page'],
    [{ name: 'account' }, 'account page'],
    [{ name: 'orders' }, 'orders page'],
  ])('opens the %j screen inside the storefront', async (route, expected) => {
    currentRoute = route;
    mount();

    expect(await screen.findByText(expected)).toBeTruthy();
    expect(screen.getByText('header')).toBeTruthy();
    expect(screen.getByText('footer')).toBeTruthy();
  });

  it('hands the slug to the product page', async () => {
    currentRoute = { name: 'product', slug: 'shoe' };
    mount();

    expect(await screen.findByText('product:shoe')).toBeTruthy();
  });

  it('hands the order to the order page', async () => {
    currentRoute = { name: 'order', id: 'o1' };
    mount();

    expect(await screen.findByText('order:o1')).toBeTruthy();
  });

  it('opens the conversation, or the list when none is named', async () => {
    currentRoute = { name: 'conversation', id: 'c1' };
    const { unmount } = render(
      <QueryClientProvider client={new QueryClient()}>
        <App />
      </QueryClientProvider>,
    );
    expect(await screen.findByText('chat:c1')).toBeTruthy();
    unmount();

    currentRoute = { name: 'messages' };
    mount();
    expect(await screen.findByText(/^chat:/)).toBeTruthy();
  });

  it('sends the sign-in screen back to the page that asked for it', async () => {
    window.history.replaceState({}, '', '/signin?next=%2Forders');
    currentRoute = { name: 'signin' };
    mount();

    expect(await screen.findByText('signin next:/orders')).toBeTruthy();
  });

  it('opens the brand book at its own address', async () => {
    currentRoute = { name: 'brand-book' };
    mount();

    expect(await screen.findByText('brand book')).toBeTruthy();
    expect(screen.getByText(copyFor('ar', 'app.brandBookTitle', { brand: BRAND.name }))).toBeTruthy();
  });

  it('says the page does not exist, and offers the way home', async () => {
    currentRoute = { name: 'unknown' };
    mount();

    expect(screen.getByText(ar('app.notFoundTitle'))).toBeTruthy();
    await userEvent.setup().click(screen.getByRole('button', { name: ar('app.home') }));
    expect(navigate).toHaveBeenCalledWith('/');
  });
});

describe('the homepage blocks', () => {
  it('draws the blocks in the admin order, and leaves out the one he hid', async () => {
    useSiteSettings.mockReturnValue({
      sections: [
        { key: 'grid', order: 1, isVisible: true },
        { key: 'hero', order: 2, isVisible: false },
        { key: 'ticker', order: 3, isVisible: true },
      ],
    });
    mount();

    const body = document.body.textContent;
    expect(body).toContain('grid:0');
    expect(body).not.toContain('hero');
    expect(body).toContain('ticker');
  });

  it('holds the shelves\' place while they load, and says so when they fail', async () => {
    catalog.loadSections.mockReturnValue(new Promise(() => {}));
    const { unmount } = render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <App />
      </QueryClientProvider>,
    );
    expect(screen.getByText('shelves loading')).toBeTruthy();
    unmount();

    catalog.loadSections.mockRejectedValue(new Error('down'));
    mount();
    expect(await screen.findByText(new RegExp(ar('section.shelvesFailed')))).toBeTruthy();
  });

  it('draws each kind of shelf in its own shape', async () => {
    catalog.loadSections.mockResolvedValue([
      { id: 's1', kind: 'products', title: 'أحدث', products: [] },
      { id: 's2', kind: 'categories', title: 'أقسام', categories: [] },
      { id: 's3', kind: 'stores', title: 'متاجر', stores: [] },
      { id: 's4', kind: 'mystery', title: '؟' },
    ]);
    mount();

    expect(await screen.findByText('shelf:أحدث')).toBeTruthy();
    expect(screen.getByText('category tiles')).toBeTruthy();
    expect(screen.getByText('store cards')).toBeTruthy();
  });

  it('says the rail did not load rather than showing an empty row', async () => {
    catalog.loadPromos.mockRejectedValue(new Error('down'));
    mount();

    expect(await screen.findByText(new RegExp(ar('promos.failed')))).toBeTruthy();
  });

  it('draws the rail when there are cards, and nothing when there are none', async () => {
    catalog.loadPromos.mockResolvedValue([{ id: 'p1' }]);
    const { unmount } = render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <App />
      </QueryClientProvider>,
    );
    expect(await screen.findByText('promo rail')).toBeTruthy();
    unmount();

    catalog.loadPromos.mockResolvedValue(null);
    mount();
    await waitFor(() => expect(catalog.loadPromos).toHaveBeenCalled());
    expect(screen.queryByText('promo rail')).toBeNull();
  });

  it('draws the window only when the store has something to say', async () => {
    const { unmount } = render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <App />
      </QueryClientProvider>,
    );
    await waitFor(() => expect(catalog.loadBrandWindow).toHaveBeenCalled());
    expect(screen.queryByText('brand window')).toBeNull();
    unmount();

    catalog.loadBrandWindow.mockResolvedValue({ line: 'سطر', photos: [] });
    mount();
    expect(await screen.findByText('brand window')).toBeTruthy();
  });

  it('puts the shop door in the window slot once the street has shops', async () => {
    catalog.loadBrandWindow.mockResolvedValue({ line: 'سطر', photos: [] });
    catalog.loadStreet.mockResolvedValue([{ store: { name: 'النور' } }]);
    mount();

    expect(await screen.findByText('brand moment')).toBeTruthy();
    expect(screen.queryByText('brand window')).toBeNull();
  });
});

describe('when the API is not up yet', () => {
  it('says the shop is starting instead of drawing an empty catalogue', () => {
    apiIsStarting();
    mount();

    expect(screen.getByText(ar('app.startingTitle'))).toBeTruthy();
    expect(screen.getByText(ar('app.startingAuto'))).toBeTruthy();
    expect(screen.queryByText('grid:0')).toBeNull();
    expect(screen.queryByText('header')).toBeNull();
  });

  it('comes back to the shop as soon as the API answers', async () => {
    apiIsStarting();
    mount();
    expect(screen.getByText(ar('app.startingTitle'))).toBeTruthy();

    act(() => apiAnswered());

    expect(await screen.findByText('grid:0')).toBeTruthy();
    expect(screen.queryByText(ar('app.startingTitle'))).toBeNull();
  });
});
