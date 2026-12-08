import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  ChevronDown,
  Moon,
  Heart,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  MessageCircle,
  Search,
  ShoppingCart,
  Sun,
  User,
  Wallet,
  Zap,
} from 'lucide-react';

import { CITIES } from '../../data/sample';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useChatUnread } from '../../hooks/useChatUnread';
import { useConfirm } from '../../context/ConfirmContext';
import { useHoverMenu } from '../../hooks/useHoverMenu';
import { useTheme } from '../../hooks/useTheme';
import { useToast } from '../../context/ToastContext';
import { useSearchSuggestions } from '../../hooks/useSearchSuggestions';
import { useCopy } from '../../lib/copy';
import { useLanguage } from '../../stores/language';
import { nameOf, toDigits } from '../../lib/format';
import { useSiteSettings } from '../../lib/site-settings';
import { currentUrl, navigate } from '../../lib/router';
import { cn } from '../../lib/utils';
import { BrandLockup } from '../BrandMark';
import { NotificationBell } from '../notifications/NotificationBell';
import { PhotoSearchPanel } from '../search/PhotoSearchPanel';
import { SearchSuggestions, useSuggestionKeys } from './SearchSuggestions';


/** The categories in the search bar's menu, in the order the shop lists them. */
const CATEGORY_OPTIONS = [
  { value: 'all', key: 'cat.all' },
  { value: 'electronics', key: 'cat.electronics' },
  { value: 'fashion', key: 'cat.fashion' },
  { value: 'home', key: 'cat.home' },
  { value: 'gaming', key: 'cat.gaming' },
];

/**
 * Two-tier header: the dark ink bar (brand, delivery, search, actions) over the
 * ink2 bar (categories + a promise line). It sticks, and gains a shadow as soon
 * as the page moves. Everything collapses at 900px into: brand · delivery ·
 * actions on one row, search on its own row, nav scrolling sideways.
 */
export function Header({
  query,
  onQueryChange,
  category,
  onCategoryChange,
  onOpenCart,
  onHome,
  onPickStore,
}) {
  const site = useSiteSettings();
  const t = useCopy();
  // The line the shop says about itself on every page. The admin's announcement
  // wins when he wrote one, then his promise, then the line it has always been.
  const notice = site.announcement?.text
    ? { text: nameOf(site.announcement.text), href: site.announcement.href }
    : { text: nameOf(site.promise) || t('header.promise'), href: null };
  const { count, pulseKey } = useCart();
  const { unread: chatUnread } = useChatUnread();
  const { show } = useToast();
  const { isSignedIn, user, signOut } = useAuth();
  const { theme, toggle: toggleTheme } = useTheme();
  const isDark = theme === 'dark';
  const confirm = useConfirm();

  /* Signing out is the one thing in the header a person cannot take back by
     looking at the page, so it asks first. */
  const askSignOut = async () => {
    const ok = await confirm({
      title: t('header.signOutTitle'),
      body: t('header.signOutBody'),
      confirmLabel: t('header.signOut'),
    });
    if (ok) await signOut();
  };
  const firstName = user && user.name ? user.name.trim().split(/\s+/)[0] : '';

  // Staff work in a dashboard, so the header gives them a door to it instead of
  // leaving them to remember the address.
  const staffHome =
    user?.role === 'admin' ? '/admin' : user?.role === 'seller' ? '/seller' : null;
  const [city, setCity] = useState(CITIES[0]);
  const { lang, toggle: toggleLang } = useLanguage();
  const [scrolled, setScrolled] = useState(false);
  const cityMenu = useHoverMenu();
  const catMenu = useHoverMenu();
  const searchFormRef = useRef(null);
  const searchInputRef = useRef(null);
  const [photoOpen, setPhotoOpen] = useState(false);
  const suggestions = useSearchSuggestions(query);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [suggestionsDismissed, setSuggestionsDismissed] = useState(false);
  const suggestionsOpen = suggestions.open && !suggestionsDismissed;

  useEffect(() => {
    setSuggestionsDismissed(false);
    setActiveIndex(-1);
  }, [query]);

  useEffect(() => {
    if (!suggestionsOpen) return undefined;
    const onPointerDown = (event) => {
      if (searchFormRef.current && !searchFormRef.current.contains(event.target)) {
        setSuggestionsDismissed(true);
        setActiveIndex(-1);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [suggestionsOpen]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  function goToSignIn() {
    navigate('/signin?next=' + encodeURIComponent(currentUrl()));
  }

  function runSearch() {
    const grid = document.getElementById('grid');
    if (grid) grid.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function submitSearch(event) {
    event.preventDefault();
    setSuggestionsDismissed(true);
    runSearch();
  }

  function pickSuggestion(index) {
    const item = suggestions.items[index];
    setSuggestionsDismissed(true);
    setActiveIndex(-1);
    if (!item) {
      runSearch();
      return;
    }

    /* The typed text would otherwise stay in the box and filter the grid to
       nothing the moment a category or a store is picked. */
    onQueryChange('');

    if (item.type === 'product') {
      navigate('/product/' + encodeURIComponent(item.slug));
      return;
    }

    if (item.type === 'category') {
      onCategoryChange(item.slug);
      runSearch();
      return;
    }

    if (item.type === 'store' && onPickStore) {
      onPickStore({ slug: item.slug, name: item.title });
      return;
    }

    runSearch();
  }

  function closeSuggestions() {
    setSuggestionsDismissed(true);
    setActiveIndex(-1);
  }

  const onSearchKeyDown = useSuggestionKeys({
    open: suggestionsOpen,
    count: suggestions.items.length,
    activeIndex,
    setActiveIndex,
    onPick: pickSuggestion,
    onClose: closeSuggestions,
  });

  function pickCity(next) {
    setCity(next);
    cityMenu.closeNow();
    show(t('header.deliveryToast', { city: nameOf(next) }));
  }

  function goToCategory(event, cat) {
    event.preventDefault();
    onCategoryChange(cat);
    const grid = document.getElementById('grid');
    if (grid) grid.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  return (
    <header
      className={cn(
        'z-60 bg-ink transition-shadow duration-300 ease-out-soft max-[900px]:static min-[901px]:sticky min-[901px]:top-0',
        scrolled && 'shadow-[0_6px_24px_rgba(15,30,27,0.28)]',
      )}
    >
      {/* ---- tier 1 ---- */}
      <div className="relative">
        <div className="mx-auto flex min-h-[78px] w-full max-w-[1280px] items-center gap-3.5 px-5 py-2.5 max-[560px]:min-h-[60px] max-[900px]:flex-wrap max-[900px]:gap-x-2 max-[900px]:gap-y-1.5 max-[900px]:py-2 max-[560px]:px-3.5">
          <a
            href="/"
            onClick={(event) => {
              if (!onHome) return;
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
              event.preventDefault();
              onHome();
            }}
            aria-label={t('header.home')}
            className="flex shrink-0 flex-col items-center rounded-sm px-2 py-0.5 max-[900px]:order-1"
          >
            <span className="origin-top max-[560px]:scale-[0.86]">
              <BrandLockup />
            </span>
          </a>

          <div
            ref={cityMenu.wrapperRef}
            className="relative shrink-0 max-[900px]:order-2"
            {...cityMenu.handlers}
          >
            <button
              type="button"
              onClick={cityMenu.toggle}
              aria-expanded={cityMenu.open}
              aria-haspopup="true"
              aria-label={nameOf(city)}
              className="flex items-center gap-1.5 rounded-pill border border-white/15 px-2.5 py-1 text-start text-white transition-colors hover:border-white/40 hover:bg-white/10 max-[900px]:min-h-[36px] max-[560px]:px-2"
            >
              <MapPin className="h-[15px] w-[15px] shrink-0 text-gold" strokeWidth={1.8} aria-hidden="true" />
              <span className="flex flex-col leading-tight max-[560px]:text-[11px] max-[560px]:font-bold">
                <span className="text-[11.5px] text-[#B9C4D2] max-[900px]:hidden">
                  {t('header.deliverTo')}
                </span>
                <span className="text-[13.5px] font-bold max-[560px]:text-xs">{nameOf(city)}</span>
              </span>
              <ChevronDown
                className={cn(
                  'h-4 w-4 text-[#93A1B4] transition-transform duration-200 ease-out-soft max-[900px]:hidden',
                  cityMenu.open && 'rotate-180',
                )}
                strokeWidth={1.7}
                aria-hidden="true"
              />
            </button>

            {cityMenu.open ? (
              <div className="menu-panel absolute start-[150px] top-[62px] z-70 w-[236px] rounded-md bg-surface p-2.5 shadow-3 animate-[pop-in_320ms_var(--ease-out-soft)] max-[900px]:start-0 max-[900px]:top-[46px]">
                <p className="px-2 pb-2 pt-1 text-xs font-bold text-muted">
                  {t('header.chooseCity')}
                </p>
                <ul role="listbox" aria-label={t('header.cityList')} className="flex flex-col">
                  {CITIES.map((option) => (
                    <li key={option.en}>
                      <button
                        type="button"
                        role="option"
                        aria-selected={option === city}
                        onClick={() => pickCity(option)}
                        className={cn(
                          'w-full rounded-xs px-2.5 py-2 text-start text-sm transition-colors hover:bg-surface2',
                          option === city && 'bg-link-tint font-bold text-link-text',
                        )}
                      >
                        {nameOf(option)}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>

          <form
            ref={searchFormRef}
            role="search"
            onSubmit={submitSearch}
            className="relative flex h-11 flex-1 items-stretch rounded-sm bg-surface transition-shadow duration-300 ease-out-soft focus-within:shadow-[0_0_0_3px_rgba(234,166,52,0.55)] min-[1180px]:min-w-[340px] max-[900px]:order-4 max-[900px]:basis-full"
          >
            {/* The menu is a real listbox, not a native <select>: a select cannot
                open on hover, and the panel has to live outside the field's
                rounded corners without being clipped by them. */}
            <div
              ref={catMenu.wrapperRef}
              className="relative flex items-center rounded-s-sm bg-surface2"
              {...catMenu.handlers}
            >
              <span className="sr-only" id="category-label">
                {t('header.category')}
              </span>
              <button
                type="button"
                aria-haspopup="listbox"
                aria-expanded={catMenu.open}
                aria-labelledby="category-label"
                onClick={catMenu.toggle}
                className="h-full pe-3 ps-[30px] text-[13.5px] font-bold text-body max-[560px]:ps-6 max-[560px]:text-xs"
              >
                {t(CATEGORY_OPTIONS.find((option) => option.value === category)?.key || 'cat.all')}
              </button>
              <ChevronDown
                className={cn(
                  'pointer-events-none absolute start-2.5 h-4 w-4 text-muted transition-transform duration-200 ease-out-soft',
                  catMenu.open && 'rotate-180',
                )}
                strokeWidth={1.7}
                aria-hidden="true"
              />
              {catMenu.open ? (
                <ul
                  role="listbox"
                  aria-labelledby="category-label"
                  className="menu-panel absolute start-0 top-[calc(100%+10px)] z-70 w-[214px] rounded-md bg-surface p-2 shadow-3 animate-[pop-in_320ms_var(--ease-out-soft)]"
                >
                  {CATEGORY_OPTIONS.map((option) => (
                    <li key={option.value}>
                      <button
                        type="button"
                        role="option"
                        aria-selected={option.value === category}
                        onClick={() => {
                          onCategoryChange(option.value);
                          catMenu.closeNow();
                        }}
                        className={cn(
                          'w-full rounded-xs px-2.5 py-2 text-start text-sm transition-colors hover:bg-surface2',
                          option.value === category && 'bg-link-tint font-bold text-link-text',
                        )}
                      >
                        {t(option.key)}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
            <input
              ref={searchInputRef}
              type="search"
              value={query}
              onChange={(event) => onQueryChange(event.target.value)}
              onKeyDown={onSearchKeyDown}
              placeholder={t('header.searchPlaceholder')}
              aria-label={t('header.searchLabel')}
              role="combobox"
              aria-autocomplete="list"
              aria-expanded={suggestionsOpen}
              aria-controls="search-suggestions"
              aria-activedescendant={
                activeIndex >= 0 ? 'search-suggestion-' + activeIndex : undefined
              }
              className="min-w-0 flex-1 border-0 bg-transparent px-3.5 text-[15px] text-body outline-none placeholder:text-placeholder max-[560px]:px-2.5 max-[560px]:text-[13.5px]"
            />
            {/* The camera sits inside the field because the photo search and the
                typed search are the same question to the shopper. */}
            <button
              type="button"
              onClick={() => setPhotoOpen(true)}
              aria-label={t('photo.open')}
              title={t('photo.open')}
              className="grid w-11 shrink-0 place-items-center text-muted transition-colors hover:text-gold-deep max-[560px]:w-9"
            >
              <Camera className="h-[20px] w-[20px]" strokeWidth={1.8} aria-hidden="true" />
            </button>
            <button
              type="submit"
              aria-label={t('header.search')}
              className="grid w-[54px] place-items-center rounded-e-sm bg-gold text-ink transition-colors hover:bg-gold-strong max-[560px]:w-[46px]"
            >
              <Search className="h-[22px] w-[22px]" strokeWidth={2} aria-hidden="true" />
            </button>

            <PhotoSearchPanel
              open={photoOpen}
              onOpenChange={setPhotoOpen}
              onTextFallback={() => {
                setPhotoOpen(false);
                // The panel's fallback is "type instead", so the cursor goes to
                // the field it is talking about rather than nowhere.
                requestAnimationFrame(() => {
                  if (searchInputRef.current) searchInputRef.current.focus();
                });
              }}
            />

            <SearchSuggestions
              id="search-suggestions"
              open={suggestionsOpen}
              items={suggestions.items}
              ready={suggestions.ready}
              loading={suggestions.loading}
              activeIndex={activeIndex}
              onPick={pickSuggestion}
              onHover={setActiveIndex}
              listLabel={t('header.suggestions')}
            />
          </form>

          <nav
            aria-label={t('header.account')}
            className="flex shrink-0 items-center gap-1 max-[900px]:order-3 max-[900px]:ms-auto"
          >
            <button
              type="button"
              onClick={toggleLang}
              aria-label={t('lang.switch')}
              title={t('lang.switch')}
              className="inline-flex h-10 min-w-10 items-center justify-center rounded-pill border border-white/15 px-2.5 font-latin text-[12.5px] font-bold tracking-[0.3px] text-white transition-colors hover:border-white/40 hover:bg-white/10 max-[900px]:h-10 max-[560px]:h-9 max-[560px]:min-w-9"
            >
              {lang === 'en' ? 'EN' : 'AR'}
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={t(isDark ? 'theme.toLight' : 'theme.toDark')}
              title={t(isDark ? 'theme.toLight' : 'theme.toDark')}
              aria-pressed={isDark}
              className="grid h-10 w-10 place-items-center rounded-pill border border-white/15 text-white transition-colors hover:border-white/40 hover:bg-white/10 max-[900px]:h-10 max-[900px]:w-10 max-[560px]:h-9 max-[560px]:w-9"
            >
              {isDark ? (
                <Moon className="h-[18px] w-[18px]" strokeWidth={1.8} aria-hidden="true" />
              ) : (
                <Sun className="h-[18px] w-[18px]" strokeWidth={1.8} aria-hidden="true" />
              )}
            </button>

            {isSignedIn ? (
              <div className="flex items-center gap-1 rounded-sm px-2.5 py-1.5 leading-tight text-white max-[1180px]:hidden">
                <span className="flex flex-col">
                  <span className="text-[11.5px] text-[#B9C4D2]">{t('header.welcome')}</span>
                  <span className="max-w-[13ch] truncate text-[13.5px] font-bold">
                    {firstName || t('header.myAccount')}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={askSignOut}
                  aria-label={t('header.signOut')}
                  title={t('header.signOut')}
                  className="ms-1 grid h-7 w-7 place-items-center rounded-full text-[#B9C4D2] transition-colors hover:bg-white/10 hover:text-white"
                >
                  <LogOut className="h-4 w-4" strokeWidth={1.9} aria-hidden="true" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={goToSignIn}
                className="flex flex-col rounded-sm px-2.5 py-1.5 text-start leading-tight text-white transition-colors hover:bg-white/10 max-[1180px]:hidden"
              >
                <span className="text-[11.5px] text-[#B9C4D2]">{t('header.signInPrompt')}</span>
                <span className="text-[13.5px] font-bold">{t('header.accountMenu')}</span>
              </button>
            )}
            {staffHome ? (
              <button
                type="button"
                onClick={() => navigate(staffHome)}
                aria-label={t('header.dashboard')}
                title={t('header.dashboard')}
                className="flex shrink-0 items-center gap-1.5 rounded-sm px-2.5 py-1.5 text-[13px] font-bold text-white transition-colors hover:bg-white/10 max-[900px]:min-h-[44px] max-[900px]:px-2"
              >
                <LayoutDashboard
                  className="h-[18px] w-[18px] text-gold"
                  strokeWidth={1.8}
                  aria-hidden="true"
                />
                <span className="max-[1180px]:hidden">{t('header.dashboard')}</span>
              </button>
            ) : null}

            <button
              type="button"
              onClick={() =>
                navigate(isSignedIn ? '/orders' : '/signin?next=' + encodeURIComponent('/orders'))
              }
              className="flex flex-col rounded-sm px-2.5 py-1.5 text-start leading-tight text-white transition-colors hover:bg-white/10 max-[1180px]:hidden"
            >
              {lang === 'en' ? (
                <span className="whitespace-nowrap text-[12.5px] font-bold">
                  {t('header.ordersOneLine')}
                </span>
              ) : (
                <>
                  <span className="text-[11.5px] text-[#B9C4D2]">{t('header.returns')}</span>
                  <span className="text-[13.5px] font-bold">{t('header.orders')}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={isSignedIn ? askSignOut : goToSignIn}
              aria-label={t(isSignedIn ? 'header.signOut' : 'header.signIn')}
              title={t(isSignedIn ? 'header.signOut' : 'header.signIn')}
              className="grid h-10 w-10 place-items-center rounded-pill border border-white/15 text-white transition-colors hover:border-white/40 hover:bg-white/10 max-[900px]:h-10 max-[900px]:w-10 max-[560px]:h-9 max-[560px]:w-9 min-[1181px]:hidden"
            >
              {isSignedIn ? (
                <span className="font-head text-[13px] font-extrabold text-gold">
                  {(firstName || '?').slice(0, 1)}
                </span>
              ) : (
                <User className="h-[18px] w-[18px]" strokeWidth={1.8} aria-hidden="true" />
              )}
            </button>

            {isSignedIn ? (
              <button
                type="button"
                onClick={() => navigate('/messages')}
                aria-label={t(chatUnread > 0 ? 'header.messagesNew' : 'header.messages')}
                title={t('header.messages')}
                className="relative grid h-10 w-10 place-items-center rounded-pill border border-white/15 text-white transition-colors hover:border-white/40 hover:bg-white/10 max-[900px]:h-10 max-[900px]:w-10 max-[560px]:h-9 max-[560px]:w-9"
              >
                <MessageCircle className="h-[18px] w-[18px]" strokeWidth={1.8} aria-hidden="true" />
                {chatUnread > 0 ? (
                  <span className="absolute -top-0.5 -end-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-pill bg-gold px-1 font-head text-[10.5px] font-extrabold text-ink">
                    {toDigits(chatUnread > 9 ? '9+' : chatUnread)}
                  </span>
                ) : null}
              </button>
            ) : null}

            <NotificationBell />

            <button
              type="button"
              onClick={onOpenCart}
              aria-label={t('header.cart')}
              className="relative grid h-10 w-10 place-items-center rounded-pill border border-white/15 text-white transition-colors hover:border-white/40 hover:bg-white/10 max-[900px]:h-10 max-[900px]:w-10 max-[560px]:h-9 max-[560px]:w-9"
            >
              <ShoppingCart className="h-[18px] w-[18px]" strokeWidth={1.8} aria-hidden="true" />
              <span
                key={pulseKey}
                className={cn(
                  'absolute end-0 top-0 grid h-[16px] min-w-[16px] translate-x-[3px] -translate-y-[3px] place-items-center rounded-pill bg-gold px-1 font-head text-[10px] font-extrabold text-ink ring-2 ring-ink',
                  pulseKey > 0 && 'card-count is-pulse',
                )}
              >
                {count}
              </span>
            </button>
          </nav>
        </div>
      </div>

      {/* ---- tier 2 ---- */}
      <div className="bg-ink2">
        <div className="mx-auto flex min-h-[46px] w-full max-w-[1280px] items-center gap-1.5 px-5 max-[900px]:flex-wrap max-[900px]:py-1 max-[560px]:px-3.5">
          <button
            type="button"
            className="inline-flex shrink-0 items-center gap-[7px] rounded-pill px-3 py-1.5 font-head text-sm font-extrabold text-white transition-colors hover:bg-white/10 max-[900px]:min-h-[44px]"
          >
            <Menu className="h-5 w-5 text-gold" strokeWidth={1.7} aria-hidden="true" />
            <span>{t('header.all')}</span>
          </button>

          <ul className="no-scrollbar flex flex-1 items-center gap-0.5 overflow-hidden max-[900px]:overflow-x-auto">
            <li className="shrink-0">
              <a
                href="#flash"
                className="inline-flex items-center gap-1.5 rounded-pill px-3 py-1.5 text-sm font-extrabold text-gold transition-colors hover:bg-white/10 max-[900px]:min-h-[44px] max-[1180px]:px-2.5 max-[1180px]:text-[13.5px]"
              >
                <Zap className="h-4 w-4 fill-gold text-gold" strokeWidth={1.7} aria-hidden="true" />
                {t('header.deals')}
              </a>
            </li>
            {site.nav.map((link) => (
              <li key={link.cat ?? link.label} className="shrink-0">
                <a
                  href={link.href}
                  onClick={(event) => (link.cat ? goToCategory(event, link.cat) : undefined)}
                  className="inline-flex items-center gap-1.5 rounded-pill px-3 py-1.5 text-sm text-[#E7EBF1] transition-colors hover:bg-white/10 hover:text-white max-[900px]:min-h-[44px] max-[1180px]:px-2.5 max-[1180px]:text-[13.5px]"
                >
                  {nameOf(link.label)}
                </a>
              </li>
            ))}
            <li className="shrink-0">
              <a
                href="/wishlist"
                className="inline-flex items-center gap-1.5 rounded-pill px-3 py-1.5 text-sm text-[#E7EBF1] transition-colors hover:bg-white/10 hover:text-white max-[900px]:min-h-[44px] max-[1180px]:px-2.5 max-[1180px]:text-[13.5px]"
              >
                <Heart className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
                {t('header.wishlist')}
              </a>
            </li>
          </ul>

          <p className="hidden shrink-0 items-center gap-[7px] ps-3 text-[13.5px] font-bold text-gold min-[1025px]:flex">
            <Wallet className="h-[18px] w-[18px]" strokeWidth={1.7} aria-hidden="true" />
            {notice.href ? (
              <a href={notice.href} className="hover:underline">
                {notice.text}
              </a>
            ) : (
              notice.text
            )}
          </p>
        </div>

        {/* the same line, as its own row, once the header collapses */}
        <p className="hidden items-center justify-center gap-[7px] border-t border-ink-line py-2 text-[13.5px] font-bold text-gold max-[900px]:flex max-[900px]:py-1.5 max-[900px]:text-[12.5px] max-[560px]:hidden">
          <Wallet className="h-[18px] w-[18px]" strokeWidth={1.7} aria-hidden="true" />
          {notice.href ? (
            <a href={notice.href} className="hover:underline">
              {notice.text}
            </a>
          ) : (
            notice.text
          )}
        </p>
      </div>
    </header>
  );
}
