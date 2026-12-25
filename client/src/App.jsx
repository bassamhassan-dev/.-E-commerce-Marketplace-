import { Fragment, Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { BRAND } from './brand';
import {
  loadBrandWindow,
  loadGridUpTo,
  loadPromos,
  loadSections,
  loadStreet,
  loadStrip,
} from './api/catalog';
import { CartDrawer } from './components/CartDrawer';
import { BestSellers } from './components/home/BestSellers';
import { BrandWindow } from './components/home/BrandWindow';
import { SectionNotice } from './components/home/SectionNotice';
import { ShelfSkeletons } from './components/home/ShelfSkeletons';
import { BrandMoment } from './components/home/BrandMoment';

import { CategoryTiles } from './components/home/CategoryTiles';
import { HeroSlider } from './components/home/HeroSlider';
import { ProductGrid } from './components/home/ProductGrid';
import { PromoSlider } from './components/home/PromoSlider';
import { SectionRow } from './components/home/SectionRow';
import { StoreCards } from './components/home/StoreCards';
import { TrustStrip } from './components/home/TrustStrip';
import { Footer } from './components/layout/Footer';
import { StoreStarting } from './components/store/StoreStarting';
import { Toast } from './components/ui/toast';
import { useCopy } from './lib/copy';
import { useStoreBoot } from './hooks/useStoreBoot';
import { TickerStrip } from './components/layout/TickerStrip';
import { orderedSections, useSiteSettings } from './lib/site-settings';
import { Header } from './components/layout/Header';
/**
 * Every screen that is not the home page, in a chunk of its own.
 *
 * A shopper on the home page used to download the seller panel, the admin
 * desk, checkout and the chat before the first product card could be drawn:
 * one 283KB bundle for a page that needs a fraction of it. A screen is now
 * fetched when its address is opened, and the home page carries only what it
 * draws.
 */
const screen = (load, name) => lazy(() => load().then((module) => ({ default: module[name] })));

const AdminSurface = screen(() => import('./components/admin/AdminSurface'), 'AdminSurface');
const SellerSurface = screen(() => import('./components/seller/SellerSurface'), 'SellerSurface');
const ProductPage = screen(() => import('./components/product/ProductPage'), 'ProductPage');
const CheckoutPage = screen(() => import('./components/checkout/CheckoutPage'), 'CheckoutPage');
const SignInPage = screen(() => import('./components/auth/SignInPage'), 'SignInPage');
const ChatPage = screen(() => import('./components/chat/ChatPage'), 'ChatPage');
const AccountScreen = screen(() => import('./components/account/AccountScreen'), 'AccountScreen');
const OrdersPage = screen(() => import('./components/orders/OrdersPage'), 'OrdersPage');
const OrderPage = screen(() => import('./components/orders/OrderPage'), 'OrderPage');
const ReturnsPage = screen(() => import('./components/returns/ReturnsPage'), 'ReturnsPage');
const ReturnPage = screen(() => import('./components/returns/ReturnPage'), 'ReturnPage');
const WishlistPage = screen(() => import('./components/wishlist/WishlistPage'), 'WishlistPage');
const BrandBookDialog = screen(() => import('./components/BrandBookDialog'), 'BrandBookDialog');
import { useCart } from './context/CartContext';
import { useToast } from './context/ToastContext';
import {
  back,
  currentPath,
  matchRoute,
  navigate,
  productPath,
  pushQuery,
  readQuery,
  searchParam,
  useRoute,
  writeQuery,
} from './lib/router';

function NotFound() {
  const t = useCopy();

  return (
    <main className="mx-auto w-full max-w-[1280px] px-5 py-16 max-[560px]:px-3.5">
      <div className="mx-auto max-w-[520px] rounded-lg border border-line bg-surface p-7 text-center shadow-2">
        <h1 className="text-[20px] font-extrabold">{t('app.notFoundTitle')}</h1>
        <p className="mt-2 text-[14px] text-muted">{t('app.notFoundBody')}</p>
        <button
          type="button"
          onClick={() => navigate('/')}
          className="mt-5 inline-flex min-h-[42px] items-center justify-center rounded-pill bg-gold px-6 font-head text-[14px] font-extrabold text-ink transition-all duration-200 hover:bg-gold-strong hover:shadow-gold active:scale-[0.98]"
        >
          {t('app.home')}
        </button>
      </div>
    </main>
  );
}

/**
 * What holds the page while a screen's own code is on its way.
 *
 * The same height as the page it replaces, so nothing jumps when it lands; no
 * spinner, because a chunk arrives in a fraction of a second and a flash of
 * chrome is worse than the wait.
 */
function ScreenFallback() {
  return <main className="min-h-[70vh]" aria-busy="true" />;
}

/** A value that only moves once it has stopped moving. */
function useDebounced(value, delay) {
  const [settled, setSettled] = useState(value);

  useEffect(() => {
    if (value === settled) return undefined;
    const timer = setTimeout(() => setSettled(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay, settled]);

  return settled;
}

export default function App() {
  const path = useRoute();
  const route = matchRoute(path);
  const t = useCopy();
  /* The filters and the page come from the address bar, so a reload, a back
     button or a shared link lands on the same set of products. */
  const [query, setQuery] = useState(() => readQuery().get('q') || '');
  const [category, setCategory] = useState(() => readQuery().get('category') || 'all');
  const [page, setPage] = useState(() => Number(readQuery().get('page')) || 1);
  /* A sort is a filter like any other: it lives in the address bar, so the
     "see all" on a shelf lands on a real page and a reload keeps it. */
  const [sort, setSort] = useState(() => readQuery().get('sort') || null);
  /* null is "not answered yet": the shelves' place is held by a skeleton until
     the merchandising read lands, so the page never shows a silent gap. */
  const site = useSiteSettings();
  // The admin's order for the blocks that are not shelves. A block he hid is
  // simply not in this list; one he never mentioned keeps its place at the end.
  const homeOrder = orderedSections(site.sections);
  /* الشارع takes the same slot as الشباك, and until it has been seen and
     approved it only appears when it is asked for by address. */
  // The shop door is the section now. The old brand window stays in the tree
  // behind its own flag: `VITE_LEGACY_WINDOW=on npm run build:client`.
  const legacyWindow = import.meta.env.VITE_LEGACY_WINDOW === 'on';
  const [brandBookOpen, setBrandBookOpen] = useState(false);
  const [storeFilter, setStoreFilter] = useState(() => {
    const slug = readQuery().get('store');
    return slug ? { slug, name: null } : null;
  });
  const { open: openCart, isOpen: cartOpen } = useCart();
  /* The shop can be open while its API is not: on a free host the API boots
     behind the page. While that is true nothing below it is trustworthy, and
     the page says so instead of drawing an empty catalogue. */
  const { starting: storeStarting, retryNow } = useStoreBoot();

  /* The shelves are the admin's rows, resolved by the server. One cached read:
     they change when the admin changes them, not while someone is reading, and
     the admin screen drops this key when it saves. A read that is still on its
     way holds the shelves' place with a skeleton rather than a silent gap. */
  const queryClient = useQueryClient();
  /* The shelves, the window, the street, the strip, the rail and the grid are
     the home page's own reads. They used to run on every route: a product page
     asked for five blocks it does not draw. */
  const isHome = route.name === 'home';
  const sectionsQuery = useQuery({
    queryKey: ['sections'],
    queryFn: loadSections,
    retry: false,
    enabled: isHome,
  });
  const sections = sectionsQuery.isPending ? null : sectionsQuery.data || [];
  const sectionsFailed = sectionsQuery.isError;

  /* الشباك is the one block on the page that is not a shelf, so it is read on its
     own: a switch and one line, and the photos behind the arch resolved from the
     live catalogue. If it is off or unreachable, the page is complete without it. */
  const brandWindow = useQuery({
    queryKey: ['brand-window'],
    queryFn: loadBrandWindow,
    retry: false,
    enabled: isHome,
  }).data;
  const street =
    useQuery({ queryKey: ['street'], queryFn: loadStreet, retry: false, enabled: isHome }).data ||
    [];
  const strip = useQuery({
    queryKey: ['strip'],
    queryFn: loadStrip,
    retry: false,
    enabled: isHome,
  }).data;

  /* The rail keeps the one thing that made it a failure rather than an empty
     row: `loadPromos` answers null for "no cards", and throws when it could not
     ask. Only the second one earns the notice. */
  const promosQuery = useQuery({
    queryKey: ['promos', 'rail'],
    queryFn: () => loadPromos('rail'),
    retry: false,
    enabled: isHome,
  });
  const promos = promosQuery.isPending ? null : promosQuery.data || [];
  const promosFailed = promosQuery.isError;

  const { message } = useToast();

  useEffect(() => {
    // The panel titles its own tabs; the storefront's title would overwrite it.
    if (
      route.name !== 'product' &&
      !route.name.startsWith('admin') &&
      !route.name.startsWith('seller')
    )
      document.title = BRAND.name + ' — ' + t('app.title');
    /* The guide has its own address and opens itself there, so it can be shown
       to someone without putting a button in a shopper's way. */
    if (route.name === 'brand-book') setBrandBookOpen(true);
  }, [route.name, t]);

  /* The grid is a server read like the shelves: the filters are the key, so a
     chip, a store or a search asks for its own page, and coming back to a set
     the reader already looked at costs nothing. Typing is settled before it
     becomes part of the key, so the grid asks once per word, not per letter. */
  const settledQuery = useDebounced(query, query ? 300 : 0);
  const gridQuery = useQuery({
    queryKey: [
      'grid',
      {
        category,
        store: storeFilter ? storeFilter.slug : null,
        q: settledQuery,
        sort: sort || 'newest',
        upTo: page,
      },
    ],
    queryFn: () =>
      loadGridUpTo({
        category,
        store: storeFilter ? storeFilter.slug : undefined,
        q: settledQuery,
        sort: sort || undefined,
        upTo: page,
      }),
    // "شوف المزيد" adds a page to the list already on screen, so those rows stay
    // put while the next page lands. A new filter starts from nothing.
    placeholderData: (previous) => (page > 1 ? previous : undefined),
    enabled: isHome,
  });
  const grid = {
    items: gridQuery.data?.items || [],
    chips: gridQuery.data?.chips || [],
    source: gridQuery.data?.source ?? null,
    error: gridQuery.data?.error ?? (gridQuery.isError ? t('grid.loadFailed') : null),
    total: gridQuery.data?.total ?? 0,
    pages: gridQuery.data?.pages ?? 1,
    loading: page === 1 && gridQuery.isPending,
    loadingMore: page > 1 && gridQuery.isFetching,
  };
  /* The store filter can arrive from a link as a slug alone; the first page of
     its products carries the name the chip shows. */
  const storeChip = storeFilter
    ? { slug: storeFilter.slug, name: storeFilter.name || gridQuery.data?.storeName || null }
    : null;

  /* Keep the address bar in step with what is on screen. */
  useEffect(() => {
    writeQuery({ q: query, category, store: storeFilter ? storeFilter.slug : null, page, sort });
  }, [query, category, storeFilter, page, sort]);

  /* A back or forward move puts the filters and the page back the way they
     were, rather than leaving the grid on the set the reader just left. */
  useEffect(() => {
    const sync = () => {
      const params = readQuery();
      setQuery(params.get('q') || '');
      setCategory(params.get('category') || 'all');
      setPage(Number(params.get('page')) || 1);
      setSort(params.get('sort') || null);
      const slug = params.get('store');
      setStoreFilter((current) =>
        slug ? { slug, name: current && current.slug === slug ? current.name : null } : null,
      );
    };
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, []);

  /* "شوف المزيد" is a real step the reader asked for, so it earns a history
     entry: back takes them to the shorter list they were reading. */
  const loadMore = useCallback(() => {
    const next = page + 1;
    pushQuery({ q: query, category, store: storeFilter ? storeFilter.slug : null, page: next });
    setPage(next);
  }, [page, query, category, storeFilter]);

  /* "شوف الكل" on a shelf is a real destination: the grid below, filtered by the
     shelf's own rule, with the address bar saying so. */
  const seeAll = useCallback((nextSort) => {
    setSort(nextSort || null);
    setQuery('');
    setCategory('all');
    setStoreFilter(null);
    setPage(1);
    if (matchRoute(currentPath()).name !== 'home') {
      navigate('/?sort=' + encodeURIComponent(nextSort || ''));
      return;
    }
    const section = document.getElementById('grid');
    if (section) section.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const openProduct = useCallback((productSlug) => {
    navigate(productPath(productSlug));
  }, []);

  /* Picking a category from a product page goes home and lands on the grid,
     not at the top of the page. */
  const pickCategory = useCallback((next) => {
    setCategory(next);
    setStoreFilter(null);
    setPage(1);
    if (matchRoute(currentPath()).name !== 'home') {
      navigate('/#grid');
      return;
    }
    const section = document.getElementById('grid');
    if (section) section.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  /* Searching from a product page takes you back to the catalogue with the
     query applied; replace, so the browser history is not one entry per key. */
  const changeQuery = useCallback((value) => {
    setQuery(value);
    setPage(1);
    if (matchRoute(currentPath()).name !== 'home') navigate('/', { replace: true });
  }, []);

  /* The admin panel is a second surface: its own chrome, its own screens, and
     none of the storefront around it. Which screen inside it is `AdminSurface`'s
     decision, so this file never grows another branch per panel page. */
  if (route.name.startsWith('admin')) {
    return (
      <Suspense fallback={<ScreenFallback />}>
        <AdminSurface route={route} />
      </Suspense>
    );
  }

  /* A seller's address is the shop's own panel, with none of the storefront
     around it either. */
  if (route.name.startsWith('seller')) {
    return (
      <Suspense fallback={<ScreenFallback />}>
        <SellerSurface route={route} />
      </Suspense>
    );
  }

  /* An empty grid is not "this shop sells nothing", it is "not yet": the API
     is booting or unreachable, and the page waits for it rather than guess. */
  if (storeStarting) return <StoreStarting onRetry={retryNow} />;

  return (
    <div id="top">
      <Header
        query={query}
        onQueryChange={changeQuery}
        category={category}
        onCategoryChange={(next) => {
          setCategory(next);
          setPage(1);
        }}
        onOpenCart={openCart}
        onHome={() => navigate('/')}
        onPickStore={(next) => {
          setStoreFilter(next);
          setCategory('all');
          setPage(1);
          const section = document.getElementById('grid');
          if (section) section.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }}
      />

      <Suspense fallback={<ScreenFallback />}>
        {route.name === 'wishlist' ? (
          <WishlistPage />
        ) : route.name === 'product' ? (
          <ProductPage
            slug={route.slug}
            onOpen={openProduct}
            onBack={() => back('/')}
            onHome={() => navigate('/')}
            onPickCategory={pickCategory}
          />
        ) : route.name === 'checkout' ? (
          <CheckoutPage />
        ) : route.name === 'brand-book' ? (
          <main className="mx-auto w-full max-w-[720px] px-5 py-16">
            <h1 className="text-[24px] font-extrabold">
              {t('app.brandBookTitle', { brand: BRAND.name })}
            </h1>
            <p className="mt-3 text-[14.5px] leading-[1.8] text-muted">{t('app.brandBookNote')}</p>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="mt-6 inline-flex min-h-[42px] items-center rounded-pill bg-gold px-6 font-head text-[14px] font-extrabold text-ink transition-all duration-200 hover:bg-gold-strong"
            >
              {t('app.backToStore')}
            </button>
          </main>
        ) : route.name === 'signin' ? (
          <SignInPage next={searchParam('next') || '/'} />
        ) : route.name === 'messages' || route.name === 'conversation' ? (
          <ChatPage conversationId={route.id ?? null} />
        ) : route.name === 'account' ? (
          <AccountScreen />
        ) : route.name === 'orders' ? (
          <OrdersPage />
        ) : route.name === 'order' ? (
          <OrderPage orderId={route.id} onBack={() => navigate('/orders')} />
        ) : route.name === 'returns' ? (
          <ReturnsPage />
        ) : route.name === 'return' ? (
          <ReturnPage returnId={route.id} onBack={() => navigate('/returns')} />
        ) : route.name === 'home' ? (
          <main>
            {homeOrder.map((key) => {
              if (key === 'ticker') {
                return <TickerStrip key={key} products={strip?.products} counts={strip?.counts} />;
              }

              if (key === 'hero') return <HeroSlider key={key} />;

              // Fills itself from the sales counter; draws nothing until something
              // has actually been delivered.
              if (key === 'bestSellers') {
                return <BestSellers key={key} onOpen={openProduct} />;
              }

              // The shelves are the admin's own rows, in their own order: this
              // block decides only where they sit on the page.
              if (key === 'shelves') {
                return (
                  <Fragment key={key}>
                    {sections === null ? <ShelfSkeletons /> : null}
                    {sectionsFailed ? (
                      <section className="mx-auto mt-7 w-full max-w-[1280px] px-5 max-[560px]:px-3.5">
                        <SectionNotice
                          message={t('section.shelvesFailed')}
                          onRetry={() => queryClient.resetQueries({ queryKey: ['sections'] })}
                        />
                      </section>
                    ) : null}
                    {(sections || []).map((section) =>
                      section.kind === 'categories' ? (
                        <CategoryTiles
                          key={section.id}
                          title={section.title}
                          categories={section.categories}
                          onPick={pickCategory}
                          onSeeAll={() => seeAll(null)}
                        />
                      ) : section.kind === 'stores' ? (
                        <StoreCards
                          key={section.id}
                          title={section.title}
                          stores={section.stores}
                          onPick={(next) => {
                            setStoreFilter(next);
                            setCategory('all');
                            setSort(null);
                            setPage(1);
                            const grid = document.getElementById('grid');
                            if (grid) grid.scrollIntoView({ behavior: 'smooth', block: 'start' });
                          }}
                          onSeeAll={() => seeAll(null)}
                        />
                      ) : section.kind === 'products' ? (
                        <SectionRow
                          key={section.id}
                          title={section.title}
                          products={section.products}
                          onOpen={openProduct}
                          onSeeAll={() => seeAll(section.key === 'new-arrivals' ? 'newest' : null)}
                        />
                      ) : null,
                    )}
                  </Fragment>
                );
              }

              // The window: the store has shown what it sells, now it says what
              // it is. Fixed between the sections, not a shelf of its own.
              if (key === 'window') {
                if (!brandWindow) return null;

                return !legacyWindow && street.length ? (
                  <BrandMoment key={key} line={brandWindow.line} />
                ) : (
                  <BrandWindow key={key} line={brandWindow.line} photos={brandWindow.photos} />
                );
              }

              if (key === 'promos') {
                if (promosFailed) {
                  return (
                    <section
                      key={key}
                      className="mx-auto mt-7 w-full max-w-[1280px] px-5 max-[560px]:px-3.5"
                    >
                      <SectionNotice
                        message={t('promos.failed')}
                        onRetry={() => queryClient.resetQueries({ queryKey: ['promos', 'rail'] })}
                      />
                    </section>
                  );
                }

                return promos === null ? null : (
                  <PromoSlider key={key} cards={promos} onPick={pickCategory} />
                );
              }

              if (key === 'grid') {
                return (
                  <ProductGrid
                    key={key}
                    items={grid.items}
                    chips={grid.chips}
                    store={storeChip}
                    onClearStore={() => {
                      setStoreFilter(null);
                      setPage(1);
                    }}
                    source={grid.source}
                    error={grid.error}
                    loading={grid.loading}
                    query={query}
                    category={category}
                    onCategoryChange={setCategory}
                    onClearSearch={() => {
                      setQuery('');
                      setCategory('all');
                      setStoreFilter(null);
                      setPage(1);
                    }}
                    sort={sort}
                    total={grid.total}
                    page={page}
                    pages={grid.pages}
                    loadingMore={grid.loadingMore}
                    onMore={loadMore}
                    onRetry={() => queryClient.resetQueries({ queryKey: ['grid'] })}
                    onOpen={openProduct}
                  />
                );
              }

              if (key === 'trust') return <TrustStrip key={key} />;

              return null;
            })}
          </main>
        ) : (
          <NotFound />
        )}
      </Suspense>

      <Footer />

      <CartDrawer />
      {brandBookOpen ? (
        <Suspense fallback={null}>
          <BrandBookDialog open={brandBookOpen} onOpenChange={setBrandBookOpen} />
        </Suspense>
      ) : null}

      {/* The drawer shows the same line above its own footer, so this one stands
          down while it is open rather than float over the checkout row. */}
      {cartOpen ? null : (
        <Toast
          message={message}
          className="fixed bottom-[26px] start-1/2 z-110 translate-x-1/2 max-[560px]:inset-x-3.5 max-[560px]:bottom-[92px] max-[560px]:translate-x-0"
        />
      )}
    </div>
  );
}
