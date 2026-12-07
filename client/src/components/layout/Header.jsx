import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Heart,
  MapPin,
  Menu,
  Palette,
  Search,
  ShoppingCart,
  Truck,
  Zap,
} from 'lucide-react';

import { CITIES, NAV_LINKS } from '../../data/sample';
import { useCart } from '../../context/CartContext';
import { useToast } from '../../context/ToastContext';
import { cn } from '../../lib/utils';
import { BrandLockup } from '../BrandMark';

/**
 * Two-tier header: the dark ink bar (brand, delivery, search, actions) over the
 * ink2 bar (categories + free shipping). It sticks, and gains a shadow as soon
 * as the page moves. Everything collapses at 900px into: brand · delivery ·
 * actions on one row, search on its own row, nav scrolling sideways.
 */
export function Header({ query, onQueryChange, category, onCategoryChange, onOpenCart, onOpenBrandBook }) {
  const { count, pulseKey } = useCart();
  const { show } = useToast();
  const [city, setCity] = useState(CITIES[0]);
  const [cityOpen, setCityOpen] = useState(false);
  const [lang, setLang] = useState('ar');
  const [scrolled, setScrolled] = useState(false);
  const cityRef = useRef(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!cityOpen) return undefined;
    const onDown = (event) => {
      if (cityRef.current && !cityRef.current.contains(event.target)) setCityOpen(false);
    };
    const onKey = (event) => {
      if (event.key === 'Escape') setCityOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [cityOpen]);

  function submitSearch(event) {
    event.preventDefault();
    const grid = document.getElementById('grid');
    if (grid) grid.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function pickCity(next) {
    setCity(next);
    setCityOpen(false);
    show('التوصيل إلى ' + next);
  }

  function goToCategory(event, cat) {
    event.preventDefault();
    onCategoryChange(cat);
    const grid = document.getElementById('grid');
    if (grid) grid.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function toggleLang() {
    const next = lang === 'ar' ? 'en' : 'ar';
    setLang(next);
    show(next === 'en' ? 'النسخة الإنجليزية قيد التجهيز' : 'أنت الآن على النسخة العربية');
  }

  return (
    <header
      className={cn(
        'sticky top-0 z-60 bg-ink transition-shadow duration-300 ease-out-soft',
        scrolled && 'shadow-[0_6px_24px_rgba(15,30,27,0.28)]',
      )}
    >
      {/* ---- tier 1 ---- */}
      <div className="relative">
        <div className="mx-auto flex min-h-[78px] w-full max-w-[1280px] items-center gap-3.5 px-5 py-2.5 max-[900px]:flex-wrap max-[900px]:gap-x-2 max-[900px]:gap-y-1.5 max-[900px]:py-2 max-[560px]:px-3.5">
          <a
            href="#top"
            aria-label="الصفحة الرئيسية"
            className="flex shrink-0 flex-col items-center rounded-sm px-2 py-0.5 max-[900px]:order-1"
          >
            <BrandLockup />
          </a>

          <div ref={cityRef} className="relative shrink-0 max-[900px]:order-2">
            <button
              type="button"
              onClick={() => setCityOpen((open) => !open)}
              aria-expanded={cityOpen}
              className="flex items-center gap-2 rounded-sm px-2.5 py-1.5 text-start text-white transition-colors hover:bg-white/10 max-[900px]:gap-1.5 max-[900px]:px-0.5"
            >
              <MapPin className="h-5 w-5 shrink-0 text-gold" strokeWidth={1.7} aria-hidden="true" />
              <span className="flex flex-col leading-tight">
                <span className="text-[11.5px] text-[#B9C4D2] max-[900px]:hidden">التوصيل إلى</span>
                <span className="text-[13.5px] font-bold max-[560px]:text-xs">{city}</span>
              </span>
              <ChevronDown className="h-4 w-4 text-[#93A1B4] max-[900px]:hidden" strokeWidth={1.7} aria-hidden="true" />
            </button>

            {cityOpen ? (
              <div className="absolute start-[150px] top-[62px] z-70 w-[236px] rounded-md bg-surface p-2.5 shadow-3 animate-[pop-in_320ms_var(--ease-out-soft)] max-[900px]:start-0 max-[900px]:top-[46px]">
                <p className="px-2 pb-2 pt-1 text-xs font-bold text-muted">اختر مدينة التوصيل</p>
                <ul role="listbox" aria-label="مدينة التوصيل" className="flex flex-col">
                  {CITIES.map((option) => (
                    <li key={option}>
                      <button
                        type="button"
                        role="option"
                        aria-selected={option === city}
                        onClick={() => pickCity(option)}
                        className={cn(
                          'w-full rounded-xs px-2.5 py-2 text-start text-sm transition-colors hover:bg-surface2',
                          option === city && 'bg-link-tint font-bold text-link',
                        )}
                      >
                        {option}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>

          <form
            role="search"
            onSubmit={submitSearch}
            className="flex h-11 flex-1 items-stretch overflow-hidden rounded-sm bg-white transition-shadow duration-300 ease-out-soft focus-within:shadow-[0_0_0_3px_rgba(234,166,52,0.55)] max-[900px]:order-4 max-[900px]:h-[42px] max-[900px]:basis-full"
          >
            <label className="relative flex items-center bg-surface2">
              <span className="sr-only">الفئة</span>
              <select
                value={category}
                onChange={(event) => onCategoryChange(event.target.value)}
                aria-label="الفئة"
                className="h-full appearance-none border-0 bg-transparent pe-3 ps-[30px] text-[13.5px] font-bold text-body max-[560px]:ps-6 max-[560px]:text-xs"
              >
                <option value="all">الكل</option>
                <option value="electronics">إلكترونيات</option>
                <option value="fashion">أزياء</option>
                <option value="home">المنزل والمطبخ</option>
                <option value="gaming">ألعاب الفيديو</option>
              </select>
              <ChevronDown
                className="pointer-events-none absolute start-2.5 h-4 w-4 text-muted"
                strokeWidth={1.7}
                aria-hidden="true"
              />
            </label>
            <input
              type="search"
              value={query}
              onChange={(event) => onQueryChange(event.target.value)}
              placeholder="ابحث عن منتجات، ماركات، وفئات…"
              aria-label="ابحث في المتجر"
              className="min-w-0 flex-1 border-0 bg-transparent px-3.5 text-[15px] text-body outline-none placeholder:text-[#8A97A6] max-[560px]:px-2.5 max-[560px]:text-[13.5px]"
            />
            <button
              type="submit"
              aria-label="بحث"
              className="grid w-[54px] place-items-center bg-gold text-ink transition-colors hover:bg-gold-strong max-[560px]:w-[46px]"
            >
              <Search className="h-[22px] w-[22px]" strokeWidth={2} aria-hidden="true" />
            </button>
          </form>

          <nav aria-label="حسابك" className="flex shrink-0 items-center gap-1 max-[900px]:order-3 max-[900px]:ms-auto">
            <button
              type="button"
              onClick={onOpenBrandBook}
              className="inline-flex h-[34px] items-center gap-[7px] rounded-pill border-[1.5px] border-gold px-3.5 text-[13px] font-bold text-gold transition-all duration-200 ease-out-soft hover:-translate-y-px hover:bg-gold hover:text-ink max-[900px]:px-2.5"
            >
              <Palette className="h-[17px] w-[17px]" strokeWidth={1.7} aria-hidden="true" />
              <span className="max-[900px]:hidden">دليل الهوية</span>
            </button>

            <button
              type="button"
              onClick={toggleLang}
              aria-label="تغيير اللغة"
              className="inline-flex items-center gap-1.5 rounded-sm px-2 py-1.5 text-[13px] text-white transition-colors hover:bg-white/10"
            >
              <span
                className={cn(
                  'grid h-[22px] w-[26px] place-items-center rounded-md font-latin text-[11px] font-semibold tracking-[0.4px] transition-colors',
                  lang === 'en' ? 'bg-gold text-ink' : 'bg-ink-soft text-gold',
                )}
              >
                {lang === 'en' ? 'EN' : 'AR'}
              </span>
              <span className="font-bold max-[1180px]:hidden">{lang === 'en' ? 'English' : 'عربي'}</span>
            </button>

            <a
              href="#account"
              className="flex flex-col rounded-sm px-2.5 py-1.5 leading-tight text-white transition-colors hover:bg-white/10 max-[1180px]:hidden"
            >
              <span className="text-[11.5px] text-[#B9C4D2]">مرحباً، سجّل الدخول</span>
              <span className="text-[13.5px] font-bold">الحساب والقوائم</span>
            </a>
            <a
              href="#orders"
              className="flex flex-col rounded-sm px-2.5 py-1.5 leading-tight text-white transition-colors hover:bg-white/10 max-[1180px]:hidden"
            >
              <span className="text-[11.5px] text-[#B9C4D2]">الإرجاع</span>
              <span className="text-[13.5px] font-bold">والطلبات</span>
            </a>

            <button
              type="button"
              onClick={onOpenCart}
              aria-label="عربة التسوق"
              className="flex items-center gap-2 rounded-sm px-2.5 py-1.5 text-white transition-colors hover:bg-white/10"
            >
              <span className="relative grid place-items-center">
                <ShoppingCart className="h-[26px] w-[26px]" strokeWidth={1.7} aria-hidden="true" />
                <span
                  key={pulseKey}
                  className={cn(
                    'absolute -top-2 -start-2.5 grid h-5 min-w-5 place-items-center rounded-pill bg-gold px-1 font-head text-[11.5px] font-extrabold text-ink',
                    pulseKey > 0 && 'card-count is-pulse',
                  )}
                >
                  {count}
                </span>
              </span>
              <span className="text-[13.5px] font-bold max-[560px]:hidden">عربة التسوق</span>
            </button>
          </nav>
        </div>
      </div>

      {/* ---- tier 2 ---- */}
      <div className="bg-ink2">
        <div className="mx-auto flex min-h-[46px] w-full max-w-[1280px] items-center gap-1.5 px-5 max-[900px]:flex-wrap max-[900px]:py-1 max-[560px]:px-3.5">
          <button
            type="button"
            className="inline-flex shrink-0 items-center gap-[7px] rounded-pill px-3 py-1.5 font-head text-sm font-extrabold text-white transition-colors hover:bg-white/10"
          >
            <Menu className="h-5 w-5 text-gold" strokeWidth={1.7} aria-hidden="true" />
            <span>الكل</span>
          </button>

          <ul className="no-scrollbar flex flex-1 items-center gap-0.5 overflow-hidden max-[900px]:overflow-x-auto">
            <li className="shrink-0">
              <a
                href="#flash"
                className="inline-flex items-center gap-1.5 rounded-pill px-3 py-1.5 text-sm font-extrabold text-gold transition-colors hover:bg-white/10 max-[1180px]:px-2.5 max-[1180px]:text-[13.5px]"
              >
                <Zap className="h-4 w-4 fill-gold text-gold" strokeWidth={1.7} aria-hidden="true" />
                عروض اليوم
              </a>
            </li>
            {NAV_LINKS.map((link) => (
              <li key={link.cat} className="shrink-0">
                <a
                  href={link.href}
                  onClick={(event) => goToCategory(event, link.cat)}
                  className="inline-flex items-center gap-1.5 rounded-pill px-3 py-1.5 text-sm text-[#E7EBF1] transition-colors hover:bg-white/10 hover:text-white max-[1180px]:px-2.5 max-[1180px]:text-[13.5px]"
                >
                  {link.label}
                </a>
              </li>
            ))}
            <li className="shrink-0">
              <a
                href="#wishlist"
                className="inline-flex items-center gap-1.5 rounded-pill px-3 py-1.5 text-sm text-[#E7EBF1] transition-colors hover:bg-white/10 hover:text-white max-[1180px]:px-2.5 max-[1180px]:text-[13.5px]"
              >
                <Heart className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
                المفضلة
                <span className="grid h-[19px] min-w-[19px] place-items-center rounded-pill bg-gold px-1 font-head text-[11px] font-extrabold text-ink">
                  2
                </span>
              </a>
            </li>
          </ul>

          <p className="hidden shrink-0 items-center gap-[7px] ps-3 text-[13.5px] font-bold text-gold min-[1025px]:flex">
            <Truck className="h-[18px] w-[18px]" strokeWidth={1.7} aria-hidden="true" />
            توصيل مجاني سريع للطلبات فوق ٥٠٠ ج.م
          </p>
        </div>

        {/* the same line, as its own row, once the header collapses */}
        <p className="hidden items-center justify-center gap-[7px] border-t border-ink-line py-2 text-[13.5px] font-bold text-gold max-[900px]:flex">
          <Truck className="h-[18px] w-[18px]" strokeWidth={1.7} aria-hidden="true" />
          توصيل مجاني سريع للطلبات فوق ٥٠٠ ج.م
        </p>
      </div>
    </header>
  );
}
