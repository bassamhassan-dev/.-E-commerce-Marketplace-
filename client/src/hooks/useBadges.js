import { useCallback, useEffect, useState } from 'react';

import { loadBadges } from '../api/account';
import { attachChatChannel } from '../lib/chat-channel';
import { useAuth } from '../context/AuthContext';

/* A safety net, not the mechanism: the socket is what moves these numbers. A
   tab that slept through a push re-reads once when it comes back, and this slow
   poll covers a socket the network will not carry at all. */
const FALLBACK_MS = 300000;

const EMPTY = Object.freeze({ notifications: 0, messages: 0 });

/**
 * The numbers on the bell and on the rail.
 *
 * They come from the server, which counts them per account and per role: the
 * buyer has a bell and a message count, the shop also has orders to confirm,
 * returns to decide and products out of stock, the desk has applications to
 * read. Nothing here computes a count from a list the screen happens to hold,
 * so a number can never disagree with the row it is counting.
 *
 * The server pushes `notification:new` to the recipient's own room, which is
 * what makes a bell work without polling. The event carries the row and the
 * unread count; the rail's other counters are re-read in the same breath,
 * because the same change usually moves one of them too.
 */
export function useBadges() {
  const { isSignedIn, user } = useAuth();
  const [badges, setBadges] = useState(EMPTY);
  const [loaded, setLoaded] = useState(false);

  const refresh = useCallback(() => {
    if (!isSignedIn) return;
    loadBadges()
      .then((next) => {
        setBadges({ ...EMPTY, ...next });
        setLoaded(true);
      })
      .catch(() => {
        /* a failed count is not a reason to take the bell away */
      });
  }, [isSignedIn]);

  useEffect(() => {
    if (!isSignedIn) {
      setBadges(EMPTY);
      setLoaded(false);
      return undefined;
    }

    refresh();

    const onNotification = (payload) => {
      if (typeof payload?.unread === 'number') {
        setBadges((current) => ({ ...current, notifications: payload.unread }));
      }
      refresh();
    };
    const onInbox = (payload) => {
      if (typeof payload?.unread === 'number') {
        setBadges((current) => ({ ...current, messages: payload.unread }));
      }
    };
    const onConnect = () => refresh();
    const onFocus = () => refresh();
    const timer = window.setInterval(refresh, FALLBACK_MS);

    // The channel arrives with its own chunk, after the page has painted: the
    // counters above are already on screen, and this only carries what changes.
    const detach = attachChatChannel((socket) => {
      socket.on('notification:new', onNotification);
      socket.on('chat:inbox', onInbox);
      socket.on('connect', onConnect);

      return () => {
        socket.off('notification:new', onNotification);
        socket.off('chat:inbox', onInbox);
        socket.off('connect', onConnect);
      };
    });
    window.addEventListener('focus', onFocus);
    window.addEventListener('dokkan:chat', refresh);
    window.addEventListener('dokkan:notifications', refresh);

    return () => {
      window.clearInterval(timer);
      detach();
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('dokkan:chat', refresh);
      window.removeEventListener('dokkan:notifications', refresh);
    };
  }, [isSignedIn, refresh]);

  return { badges, loaded, refresh, role: user?.role ?? null };
}
