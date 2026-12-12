/**
 * The chat's push channel, fetched after the page has painted.
 *
 * `socket.io-client` is 17KB gzipped and the header's badges were the only
 * thing in the entry that needed it. The numbers themselves come from one REST
 * read, so the push channel can arrive a moment later without a number being
 * late: what is late is the next push, and a push that lands in the first second
 * of a page load is a message the badge would have shown anyway on the next read.
 *
 * The import is what keeps the entry small, so it happens here rather than in
 * the two hooks that need it. A page that unmounts before the chunk lands
 * detaches what it attached instead of leaving listeners on a socket nobody
 * owns any more.
 */
export function attachChatChannel(attach) {
  let detach = null;
  let cancelled = false;

  import('../api/chatSocket')
    .then(({ openChatSocket }) => {
      if (cancelled) return;
      const socket = openChatSocket();
      if (!socket) return;
      detach = attach(socket) || null;
    })
    .catch(() => {
      /* No push channel: the counters were still read over REST. */
    });

  return () => {
    cancelled = true;
    if (detach) detach();
  };
}
