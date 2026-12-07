import { useCallback, useEffect, useRef, useState } from 'react';

import {
  loadConversations,
  loadMessages,
  markConversationRead,
  sendImage,
  sendMessage,
  uploadChatImage,
} from '../../api/chat';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { currentUrl, messagesPath, navigate } from '../../lib/router';
import { ChatThread } from './ChatThread';
import { ConversationList } from './ConversationList';

/** The list is read slowly; the open thread is the one that has to feel live. */
const LIST_POLL_MS = 15000;
const THREAD_POLL_MS = 4000;

/**
 * الرسائل: the buyer-seller chat, in the shape WhatsApp Web has.
 *
 * The address decides which thread is open (`/messages/<id>`), so a link to a
 * conversation opens that conversation and the phone's back button returns to
 * the list, instead of a screen that forgets where it was.
 *
 * A message arrives without a refresh because the open thread asks for what is
 * newer than the last message on screen every few seconds. That is a poll, not
 * a socket, and it is a deliberate choice: it needs no new dependency, no
 * server-side connection to keep alive, and it keeps working behind the free
 * host's proxy.
 */
export function ChatPage({ conversationId }) {
  const { isSignedIn, status, user } = useAuth();
  const { show } = useToast();
  const [conversations, setConversations] = useState(null);
  const [listError, setListError] = useState(false);
  const [peer, setPeer] = useState(null);
  const [messages, setMessages] = useState(null);
  const [threadError, setThreadError] = useState(null);
  const [hasMore, setHasMore] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [cardHeight, setCardHeight] = useState(null);
  const aliveRef = useRef(true);
  const cardRef = useRef(null);
  const lastIdRef = useRef(null);

  const refreshList = useCallback(
    () =>
      loadConversations()
        .then((rows) => {
          setConversations(rows);
          setListError(false);
          return rows;
        })
        .catch(() => {
          setConversations((current) => current ?? []);
          setListError(true);
          return [];
        }),
    [],
  );

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
    };
  }, []);

  /**
   * The card takes the height that is actually left under the header.
   *
   * The header is two tiers on a desk and five stacked rows on a phone, so a
   * fixed subtraction is right on one screen and cuts the composer off on the
   * other. Measuring the card's own top edge is the only number that holds for
   * both, and the composer stays where a thumb expects it.
   */
  useEffect(() => {
    if (!isSignedIn) return undefined;

    const measure = () => {
      const node = cardRef.current;
      if (!node) return;
      const top = node.getBoundingClientRect().top;
      setCardHeight(Math.max(360, Math.round(window.innerHeight - top - 16)));
    };

    measure();
    const timer = window.setTimeout(measure, 300);
    window.addEventListener('resize', measure);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('resize', measure);
    };
  }, [isSignedIn, status]);

  /**
   * One place appends messages, and it refuses an id it already has.
   *
   * The poll and the send can both bring the same message - the send's own
   * answer, and a poll that went out before it landed - so the thread keys on
   * the id rather than on who asked.
   */
  const append = useCallback((incoming) => {
    if (!incoming.length) return;

    setMessages((current) => {
      const known = new Set((current || []).map((message) => message.id));
      const fresh = incoming.filter((message) => !known.has(message.id));
      return fresh.length ? [...(current || []), ...fresh] : current || [];
    });

    lastIdRef.current = incoming[incoming.length - 1].id;
  }, []);

  /* The list: on open, every 15 seconds, and whenever the tab comes back. */
  useEffect(() => {
    if (!isSignedIn) return undefined;

    refreshList();
    const timer = window.setInterval(refreshList, LIST_POLL_MS);
    const onFocus = () => refreshList();
    window.addEventListener('focus', onFocus);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', onFocus);
    };
  }, [isSignedIn, refreshList]);

  /* The open thread: read once, then only what is new. */
  useEffect(() => {
    if (!isSignedIn || !conversationId) {
      setMessages(null);
      setPeer(null);
      setThreadError(null);
      return undefined;
    }

    let alive = true;
    lastIdRef.current = null;

    setMessages(null);
    setPeer(null);
    setThreadError(null);
    setHasMore(false);

    const seen = () => {
      markConversationRead(conversationId)
        .then(() => {
          window.dispatchEvent(new Event('dokkan:chat'));
          refreshList();
        })
        .catch(() => {
          /* a failed read receipt is not worth a message on screen */
        });
    };

    loadMessages(conversationId)
      .then(({ conversation, messages: rows, hasMore: more }) => {
        if (!alive) return;
        setPeer(conversation.peer);
        setMessages(rows);
        setHasMore(Boolean(more));
        lastIdRef.current = rows.length ? rows[rows.length - 1].id : null;
        seen();
      })
      .catch((error) => {
        if (!alive) return;
        setMessages([]);
        setThreadError(
          error?.status === 404
            ? 'المحادثة دي مش موجودة، أو مش من محادثاتك.'
            : 'مش قادرين نحمّل الرسايل دلوقتي.',
        );
      });

    const tick = () => {
      if (!alive || document.hidden) return;

      loadMessages(conversationId, lastIdRef.current ? { after: lastIdRef.current } : {})
        .then(({ messages: fresh }) => {
          if (!alive || !fresh.length) return;
          append(fresh);
          if (fresh.some((message) => !message.mine)) seen();
        })
        .catch(() => {
          /* the next tick tries again; a dropped poll is not an error screen */
        });
    };

    const timer = window.setInterval(tick, THREAD_POLL_MS);

    return () => {
      alive = false;
      window.clearInterval(timer);
    };
  }, [append, conversationId, isSignedIn, refreshList]);

  const openConversation = useCallback((id) => {
    navigate(messagesPath(id));
  }, []);

  const send = useCallback(
    async (text) => {
      setSending(true);
      try {
        append([await sendMessage(conversationId, text)]);
        refreshList();
      } catch (error) {
        show(error?.message || 'الرسالة مابعتتش، جرّب تاني');
      } finally {
        setSending(false);
      }
    },
    [append, conversationId, refreshList, show],
  );

  const pickImage = useCallback(
    async (file) => {
      setUploading(true);
      try {
        const image = await uploadChatImage(conversationId, file);
        append([await sendImage(conversationId, image)]);
        refreshList();
      } catch (error) {
        show(error?.message || 'الصورة مابعتتش، جرّب تاني');
      } finally {
        setUploading(false);
      }
    },
    [append, conversationId, refreshList, show],
  );

  const loadOlder = useCallback(async () => {
    const first = messages?.[0];
    if (!first || loadingOlder) return;

    setLoadingOlder(true);
    try {
      const page = await loadMessages(conversationId, { before: first.id });
      setMessages((current) => [...page.messages, ...(current || [])]);
      setHasMore(Boolean(page.hasMore));
    } catch {
      show('مش قادرين نحمّل الرسايل الأقدم');
    } finally {
      setLoadingOlder(false);
    }
  }, [conversationId, loadingOlder, messages, show]);

  if (status === 'loading') {
    return (
      <main className="mx-auto w-full max-w-[1280px] px-5 py-10">
        <p className="text-center text-[13.5px] text-muted">لحظة…</p>
      </main>
    );
  }

  if (!isSignedIn) {
    return (
      <main className="mx-auto w-full max-w-[520px] px-5 py-16">
        <div className="rounded-lg border border-line bg-surface p-7 text-center shadow-2">
          <h1 className="text-[20px] font-extrabold">الرسائل محتاجة تسجيل دخول</h1>
          <p className="mt-2 text-[14px] leading-relaxed text-muted">
            سجّل دخولك عشان تشوف محادثاتك مع البائعين.
          </p>
          <button
            type="button"
            onClick={() => navigate('/signin?next=' + encodeURIComponent(currentUrl()))}
            className="mt-5 inline-flex min-h-[42px] items-center justify-center rounded-pill bg-gold px-6 font-head text-[14px] font-extrabold text-ink transition-all duration-200 hover:bg-gold-strong"
          >
            سجّل الدخول
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-[1280px] px-5 py-6 max-[560px]:px-0 max-[560px]:py-0">
      <div
        ref={cardRef}
        style={cardHeight ? { height: cardHeight + 'px' } : undefined}
        className="overflow-hidden rounded-lg border border-line bg-surface shadow-2 max-[560px]:rounded-none max-[560px]:border-0 max-[560px]:shadow-none"
      >
        <div className="grid h-full min-h-[360px] grid-cols-[minmax(280px,340px)_1fr] max-[860px]:grid-cols-1">
          <div className={conversationId ? 'hidden min-[861px]:block' : 'block'}>
            <ConversationList
              conversations={conversations}
              activeId={conversationId}
              onPick={openConversation}
              loading={conversations === null && !listError}
              isSeller={user?.role === 'seller'}
            />
          </div>

          <div className={conversationId ? 'block' : 'hidden min-[861px]:block'}>
            {conversationId ? (
              <ChatThread
                peer={peer}
                messages={messages || []}
                loading={messages === null}
                error={threadError}
                hasMore={hasMore}
                loadingOlder={loadingOlder}
                onLoadOlder={loadOlder}
                onSend={send}
                onPickImage={pickImage}
                onBack={() => navigate('/messages')}
                sending={sending}
                uploading={uploading}
              />
            ) : (
              <div className="grid h-full place-items-center px-6 text-center">
                <div>
                  <p className="font-head text-[15px] font-extrabold text-body">
                    اختار محادثة تبدأ منها
                  </p>
                  <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">
                    {user?.role === 'seller'
                      ? 'كل رسايلك مع العملاء هنا، والرسايل الجديدة بتيجي لوحدها من غير ما تعمل تحديث.'
                      : 'كل رسايلك مع البائعين هنا، والرسايل الجديدة بتيجي لوحدها من غير ما تعمل تحديث.'}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
