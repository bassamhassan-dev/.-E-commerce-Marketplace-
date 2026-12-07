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
import { useCart } from './context/CartContext';
import { useToast } from './context/ToastContext';

export default function App() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [brandBookOpen, setBrandBookOpen] = useState(false);
  const [grid, setGrid] = useState({ items: [], source: null, error: null, loading: true });
  const { open: openCart } = useCart();
  const { message } = useToast();

  useEffect(() => {
    document.title = BRAND.name + ' — تسوّق كل ما تحتاجه';
  }, []);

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

  const pickCategory = useCallback((next) => {
    setCategory(next);
    const section = document.getElementById('grid');
    if (section) section.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  return (
    <div id="top">
      <Header
        query={query}
        onQueryChange={setQuery}
        category={category}
        onCategoryChange={setCategory}
        onOpenCart={openCart}
        onOpenBrandBook={() => setBrandBookOpen(true)}
      />

      <main>
        <HeroSlider />
        <CategoryCards onPick={pickCategory} onOpenBrandBook={() => setBrandBookOpen(true)} />
        <FlashDeals />
        <ProductGrid
          items={grid.items}
          source={grid.source}
          error={grid.error}
          loading={grid.loading}
          query={query}
          category={category}
          onCategoryChange={setCategory}
        />
        <TrustStrip />
      </main>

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
