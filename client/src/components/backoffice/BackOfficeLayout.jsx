import { ArrowLeft, LogOut, Store } from 'lucide-react';
import { useEffect } from 'react';

import { useAuth } from '../../context/AuthContext';
import { useConfirm } from '../../context/ConfirmContext';
import { useToast } from '../../context/ToastContext';
import { useBadges } from '../../hooks/useBadges';
import { useCopy } from '../../lib/copy';
import { initialOf, nameOf, toDigits } from '../../lib/format';
import { navigate } from '../../lib/router';
import { cn } from '../../lib/utils';
import { BrandLockup } from '../BrandMark';
import { NotificationBell } from '../notifications/NotificationBell';
import { ThemeToggle } from '../layout/ThemeToggle';
import { Toast } from '../ui/toast';

/**
 * A count on a rail entry: work waiting behind that screen, from the server.
 * Nothing is shown for zero, because a rail of zeros is noise, and the pill
 * flips its colours on the active entry so it stays readable on gold.
 */
function CountPill({ count, active }) {
  if (!count || count <= 0) return null;

  return (
    <span
      aria-hidden="true"
      className={cn(
        'ms-auto grid h-[18px] min-w-[18px] shrink-0 place-items-center rounded-pill px-1 font-head text-[10.5px] font-extrabold',
        active ? 'bg-ink text-gold' : 'bg-gold text-ink',
      )}
    >
      {count > 99 ? toDigits(99) + '+' : toDigits(count)}
    </span>
  );
}

/** The admin's own mark in the sidebar: their initial, not an icon of a person. */
function Initial({ name }) {
  const letter = initialOf(name);

  return (
    <span
      aria-hidden="true"
      className="grid h-8 w-8 shrink-0 place-items-center rounded-pill bg-gold font-head text-[14px] font-extrabold text-ink"
    >
      {letter}
    </span>
  );
}

function NavButton({ item, active, onPick, count = 0 }) {
  const t = useCopy();
  const { label, Icon } = item;

  return (
    <button
      type="button"
      onClick={() => onPick(item.href)}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'group relative flex w-full items-center gap-2.5 rounded-sm px-3 py-2.5 text-start font-head text-[13.5px] font-extrabold transition-colors duration-200',
        active
          ? 'bg-gold text-ink shadow-gold'
          : 'text-white/75 hover:bg-white/10 hover:text-white',
      )}
    >
      <Icon className="h-[17px] w-[17px] shrink-0" strokeWidth={2} aria-hidden="true" />
      <span className="truncate">{t(label)}</span>
      <CountPill count={count} active={active} />
    </button>
  );
}

/**
 * A panel's shell: a dark rail of screens, and the page beside it.
 *
 * The admin and the seller panel are the same furniture with different
 * drawers: the nav, the name on the rail and the line under the mark come in
 * as props, so a second panel costs a nav list and nothing else.
 *
 * It is deliberately quiet. The storefront's colours and type come in through
 * the same tokens, so the panel reads as the same product with the lights
 * turned up, and the rail is a list of places to go rather than a place to
 * invent a second language for the admin.
 *
 * On a narrow screen the rail becomes a strip of the same screens under the
 * brand, because an admin checking an order on a phone should not have to open
 * a drawer to find the page they are already on.
 */
export function BackOfficeLayout({
  nav,
  navItem,
  brandLine,
  panelName,
  userFallback,
  ariaLabel,
  current,
  title,
  subtitle,
  action,
  narrow = false,
  bellHref = '/orders',
  bellLabel = 'notify.allOrders',
  children,
}) {
  const { user, signOut } = useAuth();
  const confirm = useConfirm();
  const { message } = useToast();
  const t = useCopy();
  /* The rail's numbers are the server's, pushed over the socket: a shop sees
     the orders it has to confirm and the returns it has to decide, the desk
     sees the applications waiting for it. */
  const { badges } = useBadges();
  const countFor = (entry) => (entry.badge ? (badges[entry.badge] ?? 0) : 0);

  /* Both panels share this header, so both ask before signing out. */
  const askSignOut = async () => {
    const ok = await confirm({
      title: t('bo.panel.logoutAsk'),
      body: t('bo.panel.logoutBody'),
      confirmLabel: t('bo.panel.logoutConfirm'),
    });
    if (!ok) return;
    await signOut();
    navigate('/');
  };
  const item = navItem(current);
  const heading = title ?? (item ? t(item.title) : t('bo.nav.dashboard'));
  const line = subtitle ?? (item ? t(item.subtitle) : null);
  const go = (href) => navigate(href);

  // The tab says where the admin is, the same way the rail does.
  useEffect(() => {
    document.title = `${heading} — ${panelName}`;
  }, [heading, panelName]);

  return (
    <div id="top" className="min-h-screen bg-page text-body">
      <div className="mx-auto flex w-full max-w-[1560px] items-stretch">
        <aside className="sticky top-0 hidden h-screen w-[248px] shrink-0 flex-col border-e border-ink-line bg-ink2 lg:flex">
          <div className="flex flex-col gap-1.5 px-5 pb-4 pt-5">
            <BrandLockup size="sm" tone="light" />
            <span className="font-head text-[10.5px] font-extrabold tracking-[0.14em] text-white/45">
              {brandLine}
            </span>
          </div>

          <nav aria-label={ariaLabel} className="flex-1 overflow-y-auto px-3 pb-4">
            {nav.map((group) => (
              <div key={group.id} className="mb-4">
                <p className="px-3 pb-1.5 font-head text-[10.5px] font-extrabold tracking-[0.1em] text-white/40">
                  {t(group.label)}
                </p>
                <ul className="flex flex-col gap-0.5">
                  {group.items.map((entry) => (
                    <li key={entry.key}>
                      <NavButton
                        item={entry}
                        active={current === entry.key || current === entry.route}
                        onPick={go}
                        count={countFor(entry)}
                      />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>

          <div className="border-t border-white/10 px-3 py-3">
            <div className="flex items-center gap-2.5 px-1 pb-2.5">
              <Initial name={user?.name} />
              <div className="min-w-0">
                <p className="truncate font-head text-[12.5px] font-extrabold text-white">
                  {nameOf(user?.name) || userFallback}
                </p>
                <p className="truncate text-[11px] text-white/50">{user?.email || ''}</p>
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-0.5">
                <ThemeToggle />
              </div>
              <div className="flex items-center gap-0.5">
                <button
                  type="button"
                  onClick={() => go('/')}
                  title={t('bo.panel.store')}
                  className="inline-flex items-center gap-1.5 rounded-sm px-2 py-1.5 text-[12.5px] font-bold text-white/70 transition-colors hover:bg-white/10 hover:text-white"
                >
                  <Store className="h-[15px] w-[15px]" strokeWidth={2} aria-hidden="true" />
                  <span>{t('bo.panel.store')}</span>
                </button>
                <button
                  type="button"
                  onClick={askSignOut}
                  title={t('bo.panel.logout')}
                  className="inline-flex items-center gap-1.5 rounded-sm px-2 py-1.5 text-[12.5px] font-bold text-white/70 transition-colors hover:bg-white/10 hover:text-white"
                >
                  <LogOut className="h-[15px] w-[15px]" strokeWidth={2} aria-hidden="true" />
                  <span>{t('bo.panel.logout')}</span>
                </button>
              </div>
            </div>
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          <div className="border-b border-ink-line bg-ink2 lg:hidden">
            <div className="flex items-center justify-between gap-3 px-4 pt-3">
              <BrandLockup size="sm" tone="light" />
              <div className="flex items-center gap-1">
                {/* The bell and the way out are what a phone needs. The theme
                    switch goes at 560 and below, where the strip is cramped; a
                    tablet keeps it. */}
                <NotificationBell allHref={bellHref} allLabel={bellLabel} />
                <div className="flex items-center gap-0.5 max-[560px]:hidden">
                  <ThemeToggle />
                </div>
                <button
                  type="button"
                  onClick={askSignOut}
                  aria-label={t('bo.panel.logout')}
                  className="grid h-11 w-11 place-items-center rounded-sm text-white/70 transition-colors hover:bg-white/10 hover:text-white"
                >
                  <LogOut className="h-[16px] w-[16px]" strokeWidth={2} aria-hidden="true" />
                </button>
              </div>
            </div>
            <nav
              aria-label={ariaLabel}
              className="fade-x mt-2 flex flex-wrap gap-1.5 overflow-x-auto px-3 pb-3 max-[560px]:overflow-visible"
            >
              {nav
                .flatMap((group) => group.items)
                .map((entry) => {
                  const active = current === entry.key || current === entry.route;
                  return (
                    <button
                      key={entry.key}
                      type="button"
                      onClick={() => go(entry.href)}
                      aria-current={active ? 'page' : undefined}
                      className={cn(
                        'inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-pill px-3 py-1.5 font-head text-[12.5px] font-extrabold transition-colors',
                        active
                          ? 'bg-gold text-ink'
                          : 'border border-white/15 bg-white/5 text-white/75 hover:text-white',
                      )}
                    >
                      <entry.Icon
                        className="h-[14px] w-[14px]"
                        strokeWidth={2}
                        aria-hidden="true"
                      />
                      {t(entry.label)}
                      <CountPill count={countFor(entry)} active={active} />
                    </button>
                  );
                })}
            </nav>
          </div>

          <main className="px-6 pb-16 pt-6 max-[900px]:px-4 max-[560px]:px-3.5">
            {/* A screen with one column keeps the header on that column's edges,
                so the heading is not orphaned over an empty gutter. */}
            <div className={narrow ? 'mx-auto w-full max-w-[720px]' : undefined}>
              <header className="mb-5 flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
                <div className="min-w-0">
                  {item ? (
                    <p className="mb-1 font-head text-[11px] font-extrabold tracking-[0.1em] text-muted">
                      {t(item.group)}
                    </p>
                  ) : null}
                  <h1 className="font-head text-[24px] font-extrabold leading-tight text-body">
                    {heading}
                  </h1>
                  {line ? (
                    <p className="mt-1.5 max-w-[68ch] text-[13px] leading-relaxed text-muted">
                      {line}
                    </p>
                  ) : null}
                </div>
                {/* Opposite the heading on a wide screen; on a phone the
                    actions take their own row but keep the same starting edge,
                    instead of floating in the middle of the page. */}
                {action ? (
                  <div className="flex min-w-0 items-center gap-2 max-[639px]:w-full max-[639px]:justify-start">
                    {action}
                  </div>
                ) : null}
              </header>

              {children}
            </div>
          </main>
        </div>
      </div>

      {/* The panel is a second surface and its own shell, so it needs its own
          host: a screen that saved something said so into a store nothing was
          listening to, and every "saved" and "did not save" on the seller's
          settings went unseen. */}
      <Toast
        message={message}
        className="fixed bottom-[26px] start-1/2 z-110 translate-x-1/2 max-[560px]:inset-x-3.5 max-[560px]:bottom-[18px] max-[560px]:translate-x-0"
      />

      <a
        href="#top"
        className="sr-only focus:not-sr-only focus:fixed focus:bottom-4 focus:start-4 focus:z-50 focus:inline-flex focus:items-center focus:gap-1.5 focus:rounded-pill focus:bg-ink focus:px-4 focus:py-2 focus:text-[12.5px] focus:font-bold focus:text-gold"
      >
        <ArrowLeft className="h-4 w-4 rotate-90" aria-hidden="true" />
        {t('bo.skip.top')}
      </a>
    </div>
  );
}
