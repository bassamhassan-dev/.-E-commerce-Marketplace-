import { useCopy } from '../../lib/copy';
import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, CheckCheck, ImagePlus, Send, Trash2, X } from 'lucide-react';

import { nameOf, shortDay, toDigits } from '../../lib/format';
import { cn } from '../../lib/utils';
import { PeerAvatar, peerTitle } from './ConversationList';

const ROLE_LABEL = {
  seller: { ar: 'بائع', en: 'Seller' },
  customer: { ar: 'عميل', en: 'Customer' },
  admin: { ar: 'إدارة دكان', en: 'Dokkan team' },
};

function clockOf(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';

  const hours = date.getHours();
  const minutes = date.getMinutes();
  const pad = (number) => String(number).padStart(2, '0');

  return toDigits(pad(hours) + ':' + pad(minutes));
}

function dayOf(value) {
  return new Date(value).toDateString();
}

/**
 * One bubble. Mine is the one with the tick under it.
 *
 * A photo can be taken back by the person who sent it, which is why the bin is
 * only on my own photo bubbles. The server enforces the same rule, so hiding
 * the button is a convenience and not the boundary.
 */
function Bubble({ message, onDelete }) {
  const t = useCopy();
  return (
    <li className={cn('flex', message.mine ? 'justify-end' : 'justify-start')}>
      <div
        className={cn(
          'max-w-[78%] rounded-lg px-3 py-2 shadow-1 max-[560px]:max-w-[85%]',
          // The thread's own background is surface2, so an incoming bubble is
          // surface with a hairline: a different plane in both themes.
          message.mine ? 'bg-gold text-ink' : 'border border-line bg-surface text-body',
        )}
      >
        {message.kind === 'image' && message.image ? (
          <>
            <a href={message.image.url} target="_blank" rel="noreferrer" className="block">
              <img
                src={message.image.url}
                alt={t('chat.imageAlt')}
                loading="lazy"
                className="max-h-[300px] w-auto rounded-md object-cover"
              />
            </a>
            {/* The caption travels with the photo in one row, so it sits in the
                same bubble instead of arriving as a message of its own. */}
            {message.body ? (
              <p className="mt-1.5 whitespace-pre-wrap break-words text-[13.5px] leading-relaxed">
                {message.body}
              </p>
            ) : null}
          </>
        ) : (
          <p className="whitespace-pre-wrap break-words text-[13.5px] leading-relaxed">
            {message.body}
          </p>
        )}

        <span
          className={cn(
            'mt-1 flex items-center justify-end gap-1 text-[10.5px]',
            message.mine ? 'text-ink/70' : 'text-muted',
          )}
        >
          {message.mine && message.kind === 'image' && onDelete ? (
            <button
              type="button"
              onClick={() => onDelete(message)}
              aria-label={t('chat.deleteImage')}
              title={t('chat.deleteImage')}
              className="-ms-1 me-0.5 grid h-5 w-5 place-items-center rounded-full transition-colors hover:bg-ink/10"
            >
              <Trash2 className="h-3 w-3" strokeWidth={2.2} aria-hidden="true" />
            </button>
          ) : null}
          {clockOf(message.createdAt)}
          {message.mine ? (
            message.read ? (
              <CheckCheck
                className="h-3.5 w-3.5"
                strokeWidth={2.4}
                aria-label={t('chat.read')}
                role="img"
              />
            ) : (
              <Check
                className="h-3.5 w-3.5"
                strokeWidth={2.4}
                aria-label={t('chat.sent')}
                role="img"
              />
            )
          ) : null}
        </span>
      </div>
    </li>
  );
}

/**
 * The thread: who you are talking to, the messages, and the box.
 *
 * The scroll follows the newest message only when the reader is already at the
 * bottom, so reading back through an old conversation is not yanked away every
 * time a poll brings something new.
 */
export function ChatThread({
  peer,
  messages,
  loading,
  error,
  hasMore,
  loadingOlder,
  onLoadOlder,
  onSend,
  onPickImage,
  pending,
  onClearImage,
  onDeleteImage,
  onBack,
  sending,
  uploading,
}) {
  const t = useCopy();
  const [draft, setDraft] = useState('');
  const scrollRef = useRef(null);
  const fileRef = useRef(null);
  const atBottom = useRef(true);

  const title = peerTitle(peer);
  // Both labels are written in two languages, so each is read through nameOf:
  // rendering the pair itself put "[object Object]" under the name.
  const roleLabel = nameOf(ROLE_LABEL[peer?.role]);
  // The title already names them; the line under it says what they are, and the
  // shop only when the title is a person's name.
  const shopName = nameOf(peer?.store?.name);
  const context = shopName && shopName !== title ? shopName : null;
  const subtitle = [roleLabel, context].filter(Boolean).join(' · ');

  useEffect(() => {
    setDraft('');
  }, [peer?.id]);

  useEffect(() => {
    const node = scrollRef.current;
    if (!node || !atBottom.current) return;
    node.scrollTop = node.scrollHeight;
  }, [messages]);

  function onScroll() {
    const node = scrollRef.current;
    if (!node) return;
    atBottom.current = node.scrollHeight - node.scrollTop - node.clientHeight < 80;
  }

  /**
   * A keyboard opening shrinks the visual viewport, not the layout one.
   *
   * If the reader was at the bottom, they stay at the bottom: the newest
   * message must not slide out of sight when the keyboard arrives, and the
   * thread must not jump when it leaves.
   */
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return undefined;

    const keepBottom = () => {
      const node = scrollRef.current;
      if (!node || !atBottom.current) return;
      node.scrollTop = node.scrollHeight;
    };

    viewport.addEventListener('resize', keepBottom);

    return () => viewport.removeEventListener('resize', keepBottom);
  }, []);

  /**
   * Send what is staged: the words, the photo, or both.
   *
   * The draft is cleared only after the send lands, so a refused upload leaves
   * the caption where the person left it.
   */
  async function submit(event) {
    event.preventDefault();
    const text = draft.trim();
    if (sending || uploading) return;
    if (!text && !pending) return;

    const sent = await onSend(text);
    if (sent) setDraft('');
  }

  function onKeyDown(event) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      submit(event);
    }
  }

  function pickFile(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) onPickImage(file);
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center gap-2.5 border-b border-line px-3.5 py-2.5">
        <button
          type="button"
          onClick={onBack}
          aria-label={t('chat.backToMessages')}
          className="grid h-9 w-9 place-items-center rounded-full text-muted transition-colors hover:bg-surface2 min-[861px]:hidden"
        >
          <ArrowRight className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
        </button>
        <PeerAvatar name={title} size="lg" />
        <div className="min-w-0">
          <p className="truncate font-head text-[14.5px] font-extrabold text-body">{title}</p>
          {subtitle ? <p className="truncate text-[11.5px] text-muted">{subtitle}</p> : null}
        </div>
      </div>

      <div
        ref={scrollRef}
        onScroll={onScroll}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-surface2 px-3.5 py-4"
      >
        {loading ? (
          <p className="py-8 text-center text-[13px] text-muted">{t('chat.messagesLoading')}</p>
        ) : error ? (
          <p className="py-8 text-center text-[13px] text-danger">{error}</p>
        ) : (
          <>
            {hasMore ? (
              <div className="mb-3 text-center">
                <button
                  type="button"
                  onClick={onLoadOlder}
                  disabled={loadingOlder}
                  className="rounded-pill border border-line bg-surface px-3 py-1.5 text-[12px] font-bold text-muted transition-colors hover:text-body disabled:opacity-60"
                >
                  {loadingOlder ? t('chat.loadingMore') : t('chat.olderMessages')}
                </button>
              </div>
            ) : null}

            {messages.length === 0 ? (
              <div className="py-10 text-center">
                <p className="font-head text-[14px] font-extrabold text-body">
                  {t('chat.startTalking')}
                </p>
                <p className="mt-1.5 text-[12.5px] text-muted">{t('chat.noMessagesHere')}</p>
              </div>
            ) : (
              <ul className="flex flex-col gap-2">
                {messages.map((message, index) => {
                  const previous = messages[index - 1];
                  const newDay =
                    !previous || dayOf(previous.createdAt) !== dayOf(message.createdAt);

                  return (
                    <li key={message.id} className="contents">
                      {newDay ? (
                        <div className="my-1 text-center">
                          <span className="rounded-pill bg-surface px-2.5 py-0.5 text-[11px] font-bold text-muted shadow-1">
                            {shortDay(message.createdAt)}
                          </span>
                        </div>
                      ) : null}
                      <Bubble message={message} onDelete={onDeleteImage} />
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        )}
      </div>

      <form
        onSubmit={submit}
        className="shrink-0 border-t border-line px-2.5 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))]"
      >
        {/* The picked photo waits here: visible, removable, and not uploaded
            until send is pressed. It grows in over 200ms rather than snapping
            the composer taller in one frame. */}
        <div
          className={cn(
            'grid transition-all duration-200 ease-out',
            pending ? 'mb-2 grid-rows-[1fr] opacity-100' : 'mb-0 grid-rows-[0fr] opacity-0',
          )}
          aria-hidden={pending ? undefined : 'true'}
        >
          <div className="overflow-hidden">
            {pending ? (
              <div className="flex items-center gap-2.5 rounded-lg border border-line bg-surface2 p-2">
                <img
                  src={pending.url}
                  alt={t('chat.pendingAlt')}
                  className="h-14 w-14 shrink-0 rounded-md object-cover"
                />
                <span className="min-w-0 flex-1 text-[12px] leading-relaxed text-muted">
                  {uploading ? t('chat.uploading') : t('chat.pendingHint')}
                </span>
                <button
                  type="button"
                  onClick={onClearImage}
                  disabled={uploading}
                  aria-label={t('chat.removeImage')}
                  title={t('chat.removeImage')}
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-surface hover:text-danger disabled:opacity-50"
                >
                  <X className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
                </button>
              </div>
            ) : null}
          </div>
        </div>
        <div className="flex items-end gap-2">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
            aria-label={t('chat.addImage')}
            title={t('chat.addImage')}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-surface2 hover:text-body disabled:opacity-50"
          >
            <ImagePlus className="h-5 w-5" strokeWidth={1.9} aria-hidden="true" />
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            onChange={pickFile}
            className="hidden"
            aria-hidden="true"
            tabIndex={-1}
          />
          <label className="flex-1">
            <span className="sr-only">{t('chat.yourMessage')}</span>
            <textarea
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={onKeyDown}
              rows={1}
              maxLength={2000}
              placeholder={uploading ? t('chat.uploading') : t('chat.typeMessage')}
              className="max-h-32 min-h-[42px] w-full resize-none rounded-lg border border-line bg-surface px-3 py-2.5 text-[13.5px] text-body outline-none transition-shadow focus:shadow-[0_0_0_3px_rgba(234,166,52,0.35)] placeholder:text-placeholder"
            />
          </label>
          <button
            type="submit"
            disabled={(!draft.trim() && !pending) || sending || uploading}
            aria-label={t('chat.send')}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gold text-ink transition-all duration-200 hover:bg-gold-strong active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Send className="h-[18px] w-[18px]" strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
      </form>
    </div>
  );
}
