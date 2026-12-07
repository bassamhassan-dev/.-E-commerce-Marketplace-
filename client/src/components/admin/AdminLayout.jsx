import { ArrowLeft, LayoutGrid, LogOut, Tag } from 'lucide-react';

import { useAuth } from '../../context/AuthContext';
import { useConfirm } from '../../context/ConfirmContext';
import { navigate } from '../../lib/router';
import { cn } from '../../lib/utils';
import { BrandLockup } from '../BrandMark';
import { ThemeToggle } from '../layout/ThemeToggle';

const NAV = [
  { key: 'promos', label: 'كروت العروض', href: '/admin/promos', Icon: Tag },
  { key: 'blocks', label: 'أرفف العروض', href: '/admin/merch/blocks', Icon: LayoutGrid },
];

/**
 * The admin shell: its own header, a side nav, and the page's title row.
 *
 * It is deliberately plain. The storefront's colours and type come in through
 * the same tokens, so this reads as the same product with the lights turned up,
 * and the nav is a list of screens rather than a place to invent a second
 * language for the panel.
 */
export function AdminLayout({ current, title, subtitle, action, children }) {
  const { user, signOut } = useAuth();
  const confirm = useConfirm();

  const askSignOut = async () => {
    const ok = await confirm({
      title: 'تسجيل الخروج؟',
      body: 'هتخرج من لوحة التحكم وترجع للمتجر كزائر.',
      confirmLabel: 'تسجيل الخروج',
    });
    if (!ok) return;
    await signOut();
    navigate('/');
  };

  return (
    <div className="min-h-screen bg-page">
      <header className="sticky top-0 z-40 border-b border-ink-line bg-ink">
        <div className="mx-auto flex h-[64px] w-full max-w-[1280px] items-center justify-between gap-4 px-5 max-[560px]:px-3.5">
          <div className="flex items-center gap-4">
            <BrandLockup size="sm" tone="light" />
            <span className="rounded-pill bg-ink2 px-2.5 py-1 font-head text-[11.5px] font-extrabold text-gold">
              لوحة التحكم
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <ThemeToggle />
            <button
              type="button"
              onClick={() => navigate('/')}
              className="inline-flex items-center gap-1.5 rounded-sm px-2 py-1.5 text-[13px] font-bold text-white transition-colors hover:bg-white/10"
            >
              <ArrowLeft className="h-[15px] w-[15px]" strokeWidth={2} aria-hidden="true" />
              <span className="max-[720px]:hidden">المتجر</span>
            </button>
            {user ? (
              <button
                type="button"
                onClick={askSignOut}
                className="inline-flex items-center gap-1.5 rounded-sm px-2 py-1.5 text-[13px] font-bold text-white/80 transition-colors hover:bg-white/10 hover:text-white"
              >
                <LogOut className="h-[15px] w-[15px]" strokeWidth={2} aria-hidden="true" />
                <span className="max-[720px]:hidden">خروج</span>
              </button>
            ) : null}
          </div>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-[1280px] items-start gap-6 px-5 py-6 max-[900px]:flex-col max-[560px]:px-3.5">
        <nav
          aria-label="أقسام لوحة التحكم"
          className="w-[220px] shrink-0 rounded-md border border-line bg-surface p-2 shadow-1 max-[900px]:w-full"
        >
          <ul className="flex gap-1 max-[900px]:flex-row">
            {NAV.map(({ key, label, href, Icon }) => (
              <li key={key} className="max-[900px]:flex-1">
                <button
                  type="button"
                  aria-current={current === key ? 'page' : undefined}
                  onClick={() => navigate(href)}
                  className={cn(
                    'flex w-full items-center gap-2.5 rounded-sm px-3 py-2.5 text-start font-head text-[13.5px] font-extrabold transition-colors duration-200',
                    current === key ? 'bg-gold text-ink' : 'text-body hover:bg-surface2',
                  )}
                >
                  <Icon className="h-[17px] w-[17px] shrink-0" strokeWidth={2} aria-hidden="true" />
                  {label}
                </button>
              </li>
            ))}
          </ul>
        </nav>

        <main className="min-w-0 flex-1">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 className="font-head text-[22px] font-extrabold leading-tight text-body">{title}</h1>
              {subtitle ? <p className="mt-1.5 text-[13px] text-muted">{subtitle}</p> : null}
            </div>
            {action}
          </div>
          {children}
        </main>
      </div>
    </div>
  );
}
