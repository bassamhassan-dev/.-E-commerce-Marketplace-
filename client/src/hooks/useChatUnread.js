import { useCallback, useEffect, useState } from 'react';

import { loadUnreadTotal } from '../api/chat';
import { attachChatChannel } from '../lib/chat-channel';
import { useAuth } from '../context/AuthContext';

/**
 * How many messages are waiting, for the header's badge.
 *
 * The number is read once when the badge appears, and after that the server
 * pushes it: every message moves the other side's count, and every thread
 * someone opens clears it. The socket carries the count in the same event that
 * carries the message, so the badge and the thread never disagree.
 *
 * A dropped socket is not a lost count: reconnecting re-reads the total once,
 * which is also what repairs a number that drifted while the tab was asleep.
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

    const onInbox = (payload) => {
      if (typeof payload?.unread === 'number') setUnread(payload.unread);
    };
    const onConnect = () => refresh();
    const onFocus = () => refresh();

    window.addEventListener('focus', onFocus);
    // Reading a thread clears the count now; the badge does not wait for the
    // server's event to agree with the screen.
    window.addEventListener('dokkan:chat', refresh);

    // The channel itself arrives with its own chunk, after the page has painted.
    const detach = attachChatChannel((socket) => {
      socket.on('chat:inbox', onInbox);
      socket.on('connect', onConnect);

      return () => {
        socket.off('chat:inbox', onInbox);
        socket.off('connect', onConnect);
      };
    });

    return () => {
      detach();
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('dokkan:chat', refresh);
    };
  }, [isSignedIn, refresh]);

  return { unread, refresh };
}
