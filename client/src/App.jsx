import { useCallback, useEffect, useState } from 'react';

import { BRAND } from './brand';
import { loadGrid } from './api/catalog';
import { BrandBookDialog } from './components/BrandBookDialog';
import { CartDrawer } from './components/CartDrawer';
import { CategoryCards } from './components/home/CategoryCards';
import { FlashDeals } from './components/home/FlashDeals';
import { HeroSlider } from './components/home/HeroSlider';
import { ProductGrid } from './components/home/ProductGrid';
import { PromoSlider } from './components/home/PromoSlider';
import { TrustStrip } from './components/home/TrustStrip';
import { Footer } from './components/layout/Footer';
import { Header } from './components/layout/Header';
import { SignInPage } from './components/auth/SignInPage';
import { ProductPage } from './components/product/ProductPage';
import { useCart } from './context/CartContext';
import { useToast } from './context/ToastContext';
import {
  back,
  currentPath,
  matchRoute,
  navigate,
  productPath,
  searchParam,
  useRoute,
} from './lib/router';

function NotFound() {
  return (
    <main className="mx-auto w-full max-w-[1280px] px-5 py-16 max-[560px]:px-3.5">
      <div className="mx-auto max-w-[520px] rounded-lg border border-line bg-surface p-7 text-center shadow-2">
        <h1 className="text-[20px] font-extrabold">الصفحة مش موجودة</h1>
        <p className="mt-2 text-[14px] text-muted">
          الرابط اللي فتحته مش من صفحات دكان. تعال نبدأ من الأول.
        </p>
        <button
          type="button"
          onClick={() => navigate('/')}
          className="mt-5 inline-flex min-h-[42px] items-center justify-center rounded-pill bg-gold px-6 font-head text-[14px] font-extrabold text-ink transition-all duration-200 hover:bg-gold-strong hover:shadow-gold active:scale-[0.98]"
        >
          الرئيسية
        </button>
      </div>
    </main>
  );
}

export default function App() {
  const path = useRoute();
  const route = matchRoute(path);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [brandBookOpen, setBrandBookOpen] = useState(false);
  const [grid, setGrid] = useState({
    items: [],
    chips: [],
    source: null,
    error: null,
    loading: true,
  });
  const [storeFilter, setStoreFilter] = useState(null);
  const { open: openCart } = useCart();
  const { message } = useToast();

  useEffect(() => {
    if (route.name !== 'product') document.title = BRAND.name + ' — تسوّق كل ما تحتاجه';
  }, [route.name]);

  /* The server does the filtering: a chip, a store suggestion or a search is a
     request, not a sieve over the first page. Typing is debounced so the grid
     asks once the word has settled, not once per letter. */
  useEffect(() => {
    let alive = true;
    setGrid((current) => ({ ...current, loading: true }));

    const timer = setTimeout(
      () => {
        loadGrid({
          category,
          store: storeFilter ? storeFilter.slug : undefined,
          q: query,
        }).then((result) => {
          if (!alive) return;
          setGrid({ ...result, loading: false });
        });
      },
      query ? 300 : 0,
    );

    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [category, storeFilter, query]);

  const openProduct = useCallback((productSlug) => {
    navigate(productPath(productSlug));
  }, []);

  /* Picking a category from a product page goes home and lands on the grid,
     not at the top of the page. */
  const pickCategory = useCallback((next) => {
    setCategory(next);
    setStoreFilter(null);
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
    if (matchRoute(currentPath()).name !== 'home') navigate('/', { replace: true });
  }, []);

  return (
    <div id="top">
      <Header
        query={query}
        onQueryChange={changeQuery}
        category={category}
        onCategoryChange={setCategory}
        onOpenCart={openCart}
        onOpenBrandBook={() => setBrandBookOpen(true)}
        onHome={() => navigate('/')}
        onPickStore={(next) => {
          setStoreFilter(next);
          setCategory('all');
          const section = document.getElementById('grid');
          if (section) section.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }}
      />

      {route.name === 'product' ? (
        <ProductPage
          slug={route.slug}
          onOpen={openProduct}
          onBack={() => back('/')}
          onHome={() => navigate('/')}
          onPickCategory={pickCategory}
        />
      ) : route.name === 'signin' ? (
        <SignInPage next={searchParam('next') || '/'} />
      ) : route.name === 'home' ? (
        <main>
          <HeroSlider />
          <CategoryCards onPick={pickCategory} onOpenBrandBook={() => setBrandBookOpen(true)} />
          <PromoSlider onPick={pickCategory} />
          <FlashDeals onOpen={openProduct} />
          <ProductGrid
            items={grid.items}
            chips={grid.chips}
            store={storeFilter}
            onClearStore={() => setStoreFilter(null)}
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
            }}
            onOpen={openProduct}
          />
          <TrustStrip />
        </main>
      ) : (
        <NotFound />
      )}

      <Footer onOpenBrandBook={() => setBrandBookOpen(true)} />

      <CartDrawer />
      <BrandBookDialog open={brandBookOpen} onOpenChange={setBrandBookOpen} />

      {message ? (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-[26px] start-1/2 z-110 flex translate-x-1/2 items-center gap-2 rounded-pill bg-toast-bg px-5 py-2.5 text-[13.5px] font-bold text-white shadow-3 ring-1 ring-toast-ring max-[560px]:inset-x-3.5 max-[560px]:translate-x-0"
        >
          <span className="h-2 w-2 rounded-full bg-gold" aria-hidden="true" />
          {message}
        </div>
      ) : null}
    </div>
  );
}
