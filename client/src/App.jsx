import { useCallback, useEffect, useState } from 'react';

import { BRAND } from './brand';
import { loadGrid } from './api/catalog';
import { BrandBookDialog } from './components/BrandBookDialog';
import { CartDrawer } from './components/CartDrawer';
import { CategoryCards } from './components/home/CategoryCards';
import { FlashDeals } from './components/home/FlashDeals';
import { HeroSlider } from './components/home/HeroSlider';
import { ProductGrid } from './components/home/ProductGrid';
import { TrustStrip } from './components/home/TrustStrip';
import { Footer } from './components/layout/Footer';
import { Header } from './components/layout/Header';
import { ProductPage } from './components/product/ProductPage';
import { useCart } from './context/CartContext';
import { useToast } from './context/ToastContext';
import { back, currentPath, matchProduct, navigate, onRouteChange, productPath } from './lib/router';

export default function App() {
  const [path, setPath] = useState(currentPath);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [brandBookOpen, setBrandBookOpen] = useState(false);
  const [grid, setGrid] = useState({ items: [], source: null, error: null, loading: true });
  const { open: openCart } = useCart();
  const { message } = useToast();

  const slug = matchProduct(path);

  useEffect(() => onRouteChange(() => setPath(currentPath())), []);

  useEffect(() => {
    if (!slug) document.title = BRAND.name + ' — تسوّق كل ما تحتاجه';
  }, [slug]);

  useEffect(() => {
    let alive = true;
    loadGrid().then((result) => {
      if (!alive) return;
      setGrid({ ...result, loading: false });
    });
    return () => {
      alive = false;
    };
  }, []);

  const openProduct = useCallback((productSlug) => {
    navigate(productPath(productSlug));
  }, []);

  const pickCategory = useCallback((next) => {
    setCategory(next);
    if (matchProduct(currentPath())) {
      navigate('/');
      return;
    }
    const section = document.getElementById('grid');
    if (section) section.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  /* Searching from a product page takes you back to the catalogue with the
     query applied; replace, so the browser history is not one entry per key. */
  const changeQuery = useCallback((value) => {
    setQuery(value);
    if (matchProduct(currentPath())) navigate('/', { replace: true });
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
      />

      {slug ? (
        <ProductPage
          slug={slug}
          onOpen={openProduct}
          onBack={() => back('/')}
          onHome={() => navigate('/')}
          onPickCategory={pickCategory}
        />
      ) : (
        <main>
          <HeroSlider />
          <CategoryCards onPick={pickCategory} onOpenBrandBook={() => setBrandBookOpen(true)} />
          <FlashDeals onOpen={openProduct} />
          <ProductGrid
            items={grid.items}
            source={grid.source}
            error={grid.error}
            loading={grid.loading}
            query={query}
            category={category}
            onCategoryChange={setCategory}
            onOpen={openProduct}
          />
          <TrustStrip />
        </main>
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
