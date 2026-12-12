import { useCopy } from '../../lib/copy';
import { useCallback, useEffect, useRef, useState } from 'react';

import {
  deleteChatMessage,
  loadConversations,
  loadMessages,
  markConversationRead,
  sendImage,
  sendMessage,
  uploadChatImage,
} from '../../api/chat';
import { openChatSocket } from '../../api/chatSocket';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { currentUrl, messagesPath, navigate } from '../../lib/router';
import { ChatThread } from './ChatThread';
import { ConversationList } from './ConversationList';

import { chat } from '../../lib/copy/chat';
import { registerCopy } from '../../lib/copy';

/* This screen's words come with its chunk: the storefront carries none of them. */
registerCopy(chat);

/**
 * The wire message as the thread holds it.
 *
 * The socket carries one payload to both sides, so it says who sent it and each
 * client decides which side of the thread that is.
 */
function toMessage(wire, viewerId) {
  return {
    id: wire.id,
    kind: wire.kind,
    body: wire.body ?? null,
    image: wire.image ?? null,
    mine: String(wire.senderId) === String(viewerId),
    read: Boolean(wire.readAt),
    createdAt: wire.createdAt,
  };
}

/**
 * الرسائل: the buyer-seller chat, in the shape WhatsApp Web has.
 *
 * The address decides which thread is open (`/messages/<id>`), so a link to a
 * conversation opens that conversation and the phone's back button returns to
 * the list, instead of a screen that forgets where it was.
 *
 * A message arrives without a refresh because the server pushes it: the socket
 * is opened once for the app, authenticated with the same access token, and it
 * carries the message to the open thread and the new count to the badge.
 *
 * Sending stays on REST, which is what makes a dropped socket harmless: a
 * message written while the connection was down is already in the database, and
 * the reconnect fetches everything newer than the last message on screen.
 */
export function ChatPage({ conversationId }) {
  const t = useCopy();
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
  const [pending, setPending] = useState(null);
  const aliveRef = useRef(true);
  const cardRef = useRef(null);
  const lastIdRef = useRef(null);
  const conversationIdRef = useRef(conversationId);
  const pendingRef = useRef(pending);
  pendingRef.current = pending;
  const viewerId = user?.id ?? user?._id ?? null;
  const viewerIdRef = useRef(viewerId);
  viewerIdRef.current = viewerId;
  conversationIdRef.current = conversationId;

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
   * The chat fills what is left of the screen, and the screen is measured, not
   * assumed.
   *
   * Two numbers, and only two. The card's own top edge, which changes when the
   * header wraps at a different width and must not be guessed; and the visual
   * viewport's height, which is what a phone's keyboard shrinks. Neither is
   * re-measured on a height change, so the layout cannot chase the keyboard and
   * bounce: the composer ends up exactly where the keyboard's top edge is.
   */
  useEffect(() => {
    if (!isSignedIn) return undefined;

    const card = () => cardRef.current;
    const applyTop = () => {
      const node = card();
      if (!node) return;
      node.parentElement.style.setProperty(
        '--chat-top',
        Math.round(node.getBoundingClientRect().top) + 'px',
      );
    };
    const applyHeight = () => {
      const node = card();
      if (!node) return;
      const height = window.visualViewport?.height ?? window.innerHeight;
      node.parentElement.style.setProperty('--chat-vh', Math.round(height) + 'px');
    };

    applyTop();
    applyHeight();

    let lastWidth = window.innerWidth;
    const onResize = () => {
      if (window.innerWidth !== lastWidth) {
        lastWidth = window.innerWidth;
        applyTop();
      }
      applyHeight();
    };

    const viewport = window.visualViewport;
    window.addEventListener('resize', onResize);
    viewport?.addEventListener('resize', applyHeight);
    viewport?.addEventListener('scroll', applyHeight);

    return () => {
      window.removeEventListener('resize', onResize);
      viewport?.removeEventListener('resize', applyHeight);
      viewport?.removeEventListener('scroll', applyHeight);
    };
  }, [isSignedIn]);

  /**
   * The page behind the chat does not scroll while it is open.
   *
   * The thread is the only thing that moves. Without this the whole page slides
   * when a phone's keyboard opens, which is what made the screen feel unstable.
   */
  useEffect(() => {
    const { body, documentElement } = document;
    const previousOverflow = body.style.overflow;
    const previousOverscroll = documentElement.style.overscrollBehavior;

    body.style.overflow = 'hidden';
    documentElement.style.overscrollBehavior = 'none';

    return () => {
      body.style.overflow = previousOverflow;
      documentElement.style.overscrollBehavior = previousOverscroll;
    };
  }, []);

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

  /**
   * Opening a thread is what clears its count, so the same act tells the server
   * and lets the badge agree with the screen straight away.
   */
  const markSeen = useCallback(
    (id) => {
      if (!id) return;

      markConversationRead(id)
        .then(() => {
          window.dispatchEvent(new Event('dokkan:chat'));
          refreshList();
        })
        .catch(() => {
          /* a failed read receipt is not worth a message on screen */
        });
    },
    [refreshList],
  );

  /* The list: read on open, and pushed afterwards. */
  useEffect(() => {
    if (!isSignedIn) return undefined;

    refreshList();
    const onFocus = () => refreshList();
    window.addEventListener('focus', onFocus);

    return () => {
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

    loadMessages(conversationId)
      .then(({ conversation, messages: rows, hasMore: more }) => {
        if (!alive) return;
        setPeer(conversation.peer);
        setMessages(rows);
        setHasMore(Boolean(more));
        lastIdRef.current = rows.length ? rows[rows.length - 1].id : null;
        markSeen(conversationId);
      })
      .catch((error) => {
        if (!alive) return;
        setMessages([]);
        setThreadError(error?.status === 404 ? t('chat.notFound') : t('chat.loadFailed'));
      });

    return () => {
      alive = false;
    };
  }, [conversationId, isSignedIn, markSeen, t]);

  /**
   * The open thread's room.
   *
   * Joining is a request, not an assumption: the server checks that this
   * account is a participant before it puts the socket in the room. After a
   * drop the socket reconnects, so the room is joined again on every connect.
   */
  useEffect(() => {
    if (!isSignedIn || !conversationId) return undefined;

    const socket = openChatSocket();
    if (!socket) return undefined;

    const join = () => socket.emit('chat:open', { conversationId });

    join();
    socket.on('connect', join);

    return () => {
      socket.off('connect', join);
      socket.emit('chat:close', { conversationId });
    };
  }, [conversationId, isSignedIn]);

  /**
   * What the socket delivers, and what a reconnect has to repair.
   *
   * A message for the open thread is appended and read; a message for any other
   * thread only moves the list. The other side reading the thread turns my
   * ticks to seen. After a dropped connection the thread asks for everything
   * newer than the last message it holds, which is the same cursor the first
   * load uses, so nothing that happened in the gap is lost.
   */
  useEffect(() => {
    if (!isSignedIn) return undefined;

    const socket = openChatSocket();
    if (!socket) return undefined;

    const catchUp = () => {
      refreshList();

      const id = conversationIdRef.current;
      if (!id) return;

      loadMessages(id, lastIdRef.current ? { after: lastIdRef.current } : {})
        .then(({ messages: rows }) => {
          if (!rows.length) return;
          append(rows);
          if (rows.some((message) => !message.mine)) markSeen(id);
        })
        .catch(() => {
          /* the thread is already on screen; the next connect tries again */
        });
    };

    const onMessage = (payload) => {
      const id = payload?.conversationId;
      if (!id || !payload.message) return;

      refreshList();
      if (id !== conversationIdRef.current) return;

      const message = toMessage(payload.message, viewerIdRef.current);
      append([message]);
      if (!message.mine) markSeen(id);
    };

    const onRead = (payload) => {
      if (payload?.conversationId !== conversationIdRef.current) return;

      setMessages((current) =>
        current
          ? current.map((message) =>
              message.mine && !message.read ? { ...message, read: true } : message,
            )
          : current,
      );
    };

    const onInbox = () => refreshList();

    const onDeleted = (payload) => {
      const id = payload?.conversationId;
      if (!id || !payload.messageId) return;

      refreshList();
      if (id !== conversationIdRef.current) return;

      setMessages((current) =>
        current ? current.filter((message) => message.id !== payload.messageId) : current,
      );
    };

    socket.on('chat:message', onMessage);
    socket.on('chat:read', onRead);
    socket.on('chat:deleted', onDeleted);
    socket.on('chat:inbox', onInbox);
    socket.on('chat:started', onInbox);
    socket.on('connect', catchUp);

    return () => {
      socket.off('chat:message', onMessage);
      socket.off('chat:read', onRead);
      socket.off('chat:deleted', onDeleted);
      socket.off('chat:inbox', onInbox);
      socket.off('chat:started', onInbox);
      socket.off('connect', catchUp);
    };
  }, [append, isSignedIn, markSeen, refreshList]);

  const openConversation = useCallback((id) => {
    navigate(messagesPath(id));
  }, []);

  /**
   * Picking a photo only stages it, with a local preview. Nothing is uploaded
   * until send is pressed, so a wrong pick costs nothing and leaves no orphan
   * file in the shop's Cloudinary account.
   *
   * The preview is a data: URL rather than a blob: one because the page's own
   * policy allows data: images and not blob:, and a preview is no reason to
   * loosen it.
   */
  const pickImage = useCallback((file) => {
    const reader = new FileReader();
    reader.onload = () => setPending({ file, url: String(reader.result) });
    reader.readAsDataURL(file);
  }, []);

  const clearImage = useCallback(() => setPending(null), []);

  /**
   * Send what is in the composer: the words alone, or the staged photo with the
   * words as its caption.
   *
   * It answers whether the send landed, because the thread keeps the draft and
   * the staged photo on screen until it did. A failed upload must not cost the
   * person the caption they typed or the photo they picked.
   */
  const send = useCallback(
    async (text) => {
      const staged = pendingRef.current;
      if (sending || uploading) return false;
      if (!text && !staged) return false;

      if (!staged) {
        setSending(true);
        try {
          append([await sendMessage(conversationId, text)]);
          refreshList();
          return true;
        } catch (error) {
          show(error?.message || t('chat.sendFailed'));
          return false;
        } finally {
          setSending(false);
        }
      }

      setUploading(true);
      try {
        const image = await uploadChatImage(conversationId, staged.file);
        append([await sendImage(conversationId, image, text)]);
        clearImage();
        refreshList();
        return true;
      } catch (error) {
        show(error?.message || t('chat.imageFailed'));
        return false;
      } finally {
        setUploading(false);
      }
    },
    [append, clearImage, conversationId, refreshList, sending, show, t, uploading],
  );

  /* A staged photo belongs to the thread it was picked in. */
  useEffect(() => {
    clearImage();
  }, [clearImage, conversationId]);

  /**
   * Taking a photo back. The server destroys the file before it drops the row,
   * so the two answers are different: a refused delete means the photo is still
   * in the thread and still on Cloudinary, and the toast says that rather than
   * "try again" over a bubble that quietly stayed.
   */
  const removeImage = useCallback(
    async (message) => {
      try {
        await deleteChatMessage(conversationId, message.id);
        setMessages((current) =>
          current ? current.filter((row) => row.id !== message.id) : current,
        );
        refreshList();
      } catch (error) {
        show(
          error?.code === 'CHAT_IMAGE_DELETE_FAILED'
            ? t('chat.deleteStorageFailed')
            : t('chat.deleteFailed'),
        );
      }
    },
    [conversationId, refreshList, show, t],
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
      show(t('chat.olderFailed'));
    } finally {
      setLoadingOlder(false);
    }
  }, [conversationId, loadingOlder, messages, show, t]);

  if (status === 'loading') {
    return (
      <main className="mx-auto w-full max-w-[1280px] px-5 py-10">
        <p className="text-center text-[13.5px] text-muted">{t('chat.moment')}</p>
      </main>
    );
  }

  if (!isSignedIn) {
    return (
      <main className="mx-auto w-full max-w-[520px] px-5 py-16">
        <div className="rounded-lg border border-line bg-surface p-7 text-center shadow-2">
          <h1 className="text-[20px] font-extrabold">{t('chat.signInTitle')}</h1>
          <p className="mt-2 text-[14px] leading-relaxed text-muted">{t('chat.signInBody')}</p>
          <button
            type="button"
            onClick={() => navigate('/signin?next=' + encodeURIComponent(currentUrl()))}
            className="mt-5 inline-flex min-h-[42px] items-center justify-center rounded-pill bg-gold px-6 font-head text-[14px] font-extrabold text-ink transition-all duration-200 hover:bg-gold-strong"
          >
            {t('chat.signIn')}
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-[1280px] px-5 py-6 max-[560px]:px-0 max-[560px]:py-0">
      <div
        ref={cardRef}
        style={{
          height: 'calc(var(--chat-vh, 100dvh) - var(--chat-top, 0px))',
          minHeight: 0,
        }}
        className="overflow-hidden rounded-lg border border-line bg-surface shadow-2 max-[560px]:rounded-none max-[560px]:border-0 max-[560px]:shadow-none"
      >
        <div className="grid h-full min-h-0 grid-cols-[minmax(280px,340px)_1fr] max-[860px]:grid-cols-1">
          <div className={conversationId ? 'hidden min-h-0 min-[861px]:block' : 'block min-h-0'}>
            <ConversationList
              conversations={conversations}
              activeId={conversationId}
              onPick={openConversation}
              loading={conversations === null && !listError}
              isSeller={user?.role === 'seller'}
            />
          </div>

          <div className={conversationId ? 'block min-h-0' : 'hidden min-h-0 min-[861px]:block'}>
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
                pending={pending}
                onClearImage={clearImage}
                onDeleteImage={removeImage}
                onBack={() => navigate('/messages')}
                sending={sending}
                uploading={uploading}
              />
            ) : (
              <div className="grid h-full place-items-center px-6 text-center">
                <div>
                  <p className="font-head text-[15px] font-extrabold text-body">
                    {t('chat.pickConversation')}
                  </p>
                  <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">
                    {user?.role === 'seller'
                      ? t('chat.emptySellerView')
                      : t('chat.emptyShopperView')}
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
