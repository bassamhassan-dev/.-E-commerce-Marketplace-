import { useCopy } from '../../lib/copy';
import { useEffect, useRef, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';

import {
  loadNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../../api/account';
import { useAuth } from '../../context/AuthContext';
import { useBadges } from '../../hooks/useBadges';
import { notificationCopy, notificationPath } from '../../lib/notifications';
import { timeAgo } from '../../lib/orderStatus';
import { navigate } from '../../lib/router';
import { cn } from '../../lib/utils';

/**
 * The bell, for whoever is signed in.
 *
 * The number is the server's, pushed over the socket the app already holds, so
 * the bell does not poll to notice something happened: `notification:new`
 * carries the row and the count to the person it is for. The list itself is
 * read when the panel is opened, because a panel nobody opened does not need
 * its twenty rows.
 *
 * It is the same control for a buyer, a shop and the desk. What changes is the
 * words in the rows (lib/notifications.js) and where a row takes you, which is
 * the record it is about.
 */
export function NotificationBell({ allHref = '/orders', allLabel = 'notify.allOrders' }) {
  const t = useCopy();
  const { isSignedIn } = useAuth();
  const { badges, refresh: refreshBadges } = useBadges();
  const unread = badges.notifications ?? 0;
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  /* where the panel's top edge sits while it is pinned to the viewport on a
     phone: the bell's own bottom, measured when it opens */
  const [panelTop, setPanelTop] = useState(null);
  const wrapperRef = useRef(null);

  useEffect(() => {
    if (!isSignedIn) {
      setOpen(false);
      setItems(null);
    }
  }, [isSignedIn]);

  useEffect(() => {
    if (!open) return undefined;

    const onPointerDown = (event) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) setOpen(false);
    };
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    const onScroll = () => {
      if (window.matchMedia('(max-width: 900px)').matches) setOpen(false);
    };

    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('scroll', onScroll, { passive: true });

    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('scroll', onScroll);
    };
  }, [open]);

  function toggle() {
    const next = !open;
    setOpen(next);

    if (!next) return;

    if (wrapperRef.current) {
      setPanelTop(Math.round(wrapperRef.current.getBoundingClientRect().bottom) + 12);
    }

    setLoading(true);
    setError(null);
    loadNotifications({ limit: 20 })
      .then((data) => {
        setItems(data.notifications ?? []);
        refreshBadges();
      })
      .catch((failure) => setError(failure.message || t('notify.err.load')))
      .finally(() => setLoading(false));
  }

  function openNotification(notification) {
    setOpen(false);

    if (!notification.read) {
      markNotificationRead(notification.id)
        .then(() => {
          setItems((current) =>
            (current ?? []).map((item) =>
              item.id === notification.id ? { ...item, read: true } : item,
            ),
          );
          refreshBadges();
        })
        .catch(() => {});
    }

    /* A row that names a record opens that record. A row that does not is
       still worth reading, and it does not pretend to be a link. */
    const path = notificationPath(notification);
    if (path) navigate(path);
  }

  function markAll() {
    markAllNotificationsRead()
      .then(() => {
        setItems((current) => (current ?? []).map((item) => ({ ...item, read: true })));
        refreshBadges();
      })
      .catch(() => {});
  }

  if (!isSignedIn) return null;

  return (
    <div ref={wrapperRef} className="relative">
      <button
        type="button"
        onClick={toggle}
        aria-label={unread > 0 ? t('notify.ariaUnread', { count: unread }) : t('notify.ariaAll')}
        aria-expanded={open}
        aria-haspopup="true"
        /* The same control shape as every other icon in the header: one pill,
           one stroke, one size, whether or not the row is signed in. */
        className="relative flex h-10 w-10 items-center justify-center rounded-pill border border-white/15 text-white transition-colors hover:border-white/40 hover:bg-white/10"
      >
        <span className="relative grid place-items-center">
          <Bell className="h-[18px] w-[18px]" strokeWidth={1.8} aria-hidden="true" />
          {unread > 0 ? (
            <span className="absolute end-0 top-0 grid h-[15px] min-w-[15px] translate-x-[3px] -translate-y-[3px] place-items-center rounded-pill bg-gold px-1 font-head text-[10px] font-extrabold text-ink ring-2 ring-ink max-[560px]:h-[13px] max-[560px]:min-w-[13px] max-[560px]:text-[9px]">
              {unread > 9 ? t('notify.moreThanNine') : unread}
            </span>
          ) : null}
        </span>
      </button>

      {open ? (
        <div
          style={panelTop ? { '--panel-top': panelTop + 'px' } : undefined}
          className="menu-panel absolute end-0 top-[calc(100%+12px)] z-70 w-[min(380px,calc(100vw-24px))] overflow-hidden rounded-md bg-surface shadow-3 animate-[pop-in_320ms_var(--ease-out-soft)] max-[900px]:fixed max-[900px]:inset-x-3 max-[900px]:top-[var(--panel-top,90px)] max-[900px]:w-auto"
        >
          <header className="flex items-center justify-between border-b border-line px-3.5 py-2.5">
            <p className="font-head text-[13.5px] font-extrabold">{t('notify.title')}</p>
            {unread > 0 ? (
              <button
                type="button"
                onClick={markAll}
                className="inline-flex items-center gap-1 text-[11.5px] font-bold text-link-text hover:underline"
              >
                <CheckCheck className="h-3.5 w-3.5" strokeWidth={2.2} aria-hidden="true" />
                {t('notify.markAll')}
              </button>
            ) : null}
          </header>

          <div className="max-h-[min(60vh,420px)] overflow-y-auto">
            {loading ? (
              <p className="px-4 py-6 text-center text-[13px] text-muted">{t('notify.loading')}</p>
            ) : error ? (
              <p className="px-4 py-6 text-center text-[13px] text-danger">{error}</p>
            ) : items && items.length > 0 ? (
              <ul className="divide-y divide-line">
                {items.map((notification) => {
                  const copy = notificationCopy(notification);

                  return (
                    <li key={notification.id}>
                      <button
                        type="button"
                        onClick={() => openNotification(notification)}
                        className={cn(
                          'flex w-full flex-col items-start gap-1 px-3.5 py-3 text-start transition-colors hover:bg-surface2',
                          !notification.read && 'bg-gold-tint/40',
                        )}
                      >
                        <span className="flex w-full items-center justify-between gap-2">
                          <span className="font-head text-[12.5px] font-extrabold text-body">
                            {copy.title}
                          </span>
                          <span className="shrink-0 text-[10.5px] text-muted">
                            {timeAgo(notification.createdAt)}
                          </span>
                        </span>
                        <span className="text-[12px] leading-[1.7] text-muted">{copy.body}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="px-4 py-6 text-center text-[13px] text-muted">{t('notify.empty')}</p>
            )}
          </div>

          <footer className="border-t border-line px-3.5 py-2">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                navigate(allHref);
              }}
              className="w-full text-center text-[12px] font-bold text-link-text hover:underline"
            >
              {t(allLabel)}
            </button>
          </footer>
        </div>
      ) : null}
    </div>
  );
}
