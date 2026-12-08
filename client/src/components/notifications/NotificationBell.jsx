import { useCopy } from '../../lib/copy';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';

import {
  loadNotifications,
  loadUnreadCount,
  markAllNotificationsRead,
  markNotificationRead,
} from '../../api/account';
import { useAuth } from '../../context/AuthContext';
import { notificationCopy, timeAgo } from '../../lib/orderStatus';
import { navigate } from '../../lib/router';
import { cn } from '../../lib/utils';

const POLL_MS = 60000;

/**
 * The customer's bell.
 *
 * It polls one number - how many are unread - once a minute, and on the moment
 * the tab comes back into focus, because a notification is only useful while the
 * customer is looking. The list itself is read when the panel is opened, not on
 * the timer.
 */
export function NotificationBell() {
  const t = useCopy();
  const { isSignedIn } = useAuth();
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  /* where the panel's top edge sits while it is pinned to the viewport on a
     phone: the bell's own bottom, measured when it opens */
  const [panelTop, setPanelTop] = useState(null);
  const wrapperRef = useRef(null);

  const refreshCount = useCallback(() => {
    if (!isSignedIn) return;
    loadUnreadCount()
      .then((count) => setUnread(count))
      .catch(() => {
        /* a failed count is not a reason to take the bell away */
      });
  }, [isSignedIn]);

  useEffect(() => {
    if (!isSignedIn) {
      setUnread(0);
      setOpen(false);
      setItems(null);
      return undefined;
    }

    refreshCount();
    const timer = window.setInterval(refreshCount, POLL_MS);
    const onFocus = () => refreshCount();
    window.addEventListener('focus', onFocus);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', onFocus);
    };
  }, [isSignedIn, refreshCount]);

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
        setUnread(data.meta?.unread ?? 0);
      })
      .catch((failure) => setError(failure.message || t('notify.err.load')))
      .finally(() => setLoading(false));
  }

  function openNotification(notification) {
    setOpen(false);

    if (!notification.read) {
      markNotificationRead(notification.id)
        .then(() => {
          setUnread((count) => Math.max(0, count - 1));
          setItems((current) =>
            (current ?? []).map((item) =>
              item.id === notification.id ? { ...item, read: true } : item,
            ),
          );
        })
        .catch(() => {});
    }

    if (notification.order?.id) navigate('/orders/' + notification.order.id);
  }

  function markAll() {
    markAllNotificationsRead()
      .then(() => {
        setUnread(0);
        setItems((current) => (current ?? []).map((item) => ({ ...item, read: true })));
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
        className="relative flex h-10 w-10 items-center justify-center rounded-pill border border-white/15 text-white transition-colors hover:border-white/40 hover:bg-white/10 max-[560px]:h-9 max-[560px]:w-9"
      >
        <span className="relative grid place-items-center">
          <Bell className="h-[18px] w-[18px]" strokeWidth={1.8} aria-hidden="true" />
          {unread > 0 ? (
            <span className="absolute end-0 top-0 grid h-[16px] min-w-[16px] translate-x-[3px] -translate-y-[3px] place-items-center rounded-pill bg-gold px-1 font-head text-[10px] font-extrabold text-ink ring-2 ring-ink">
              {unread > 9 ? t('notify.moreThanNine') : unread}
            </span>
          ) : null}
        </span>
        <span className="text-[13.5px] font-bold max-[1180px]:hidden">{t('notify.title')}</span>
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
                navigate('/orders');
              }}
              className="w-full text-center text-[12px] font-bold text-link-text hover:underline"
            >
              {t('notify.allOrders')}
            </button>
          </footer>
        </div>
      ) : null}
    </div>
  );
}
