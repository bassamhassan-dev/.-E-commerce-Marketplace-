import { useCallback, useEffect, useState } from 'react';

import { loadUnreadTotal } from '../api/chat';
import { useAuth } from '../context/AuthContext';

const POLL_MS = 30000;

/**
 * How many messages are waiting, for the header's badge.
 *
 * One number, polled slowly and on the moment the tab comes back: a badge that
 * is a few seconds late costs nothing, and the thread itself polls faster while
 * it is open.
 */
export function useChatUnread() {
  const { isSignedIn } = useAuth();
  const [unread, setUnread] = useState(0);

  const refresh = useCallback(() => {
    if (!isSignedIn) return;
    loadUnreadTotal()
      .then(setUnread)
      .catch(() => {
        /* a failed count is not a reason to hide the icon */
      });
  }, [isSignedIn]);

  useEffect(() => {
    if (!isSignedIn) {
      setUnread(0);
      return undefined;
    }

    refresh();
    const timer = window.setInterval(refresh, POLL_MS);
    const onFocus = () => refresh();
    window.addEventListener('focus', onFocus);
    // Reading a thread clears the count now; the badge does not wait for the
    // next tick to agree with the screen.
    window.addEventListener('dokkan:chat', refresh);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('dokkan:chat', refresh);
    };
  }, [isSignedIn, refresh]);

  return { unread, refresh };
}
