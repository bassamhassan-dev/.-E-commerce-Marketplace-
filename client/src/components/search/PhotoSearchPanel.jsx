import { useEffect, useRef, useState } from 'react';
import { Camera, ImagePlus, Loader2, Search } from 'lucide-react';

import { PHOTO_MAX_BYTES, previewOf, searchByImage } from '../../api/visualSearch';
import { useCopy } from '../../lib/copy';
import { toDigits } from '../../lib/format';
import { ProductCard } from '../home/ProductCard';
import { Dialog, DialogCloseButton, DialogTitle } from '../ui/dialog';

/**
 * البحث بالصورة: the photo search dialog.
 *
 * Three states and one fallback, in that order: pick a photo, wait while the
 * server reads it, see the closest products with the similarity the server
 * computed. If the call fails the panel says so and hands the shopper back to
 * the text search, because a photo search that is down must never leave them
 * with nothing to type in.
 *
 * The percentage is a similarity, not a match claim: the same garment in another
 * colour scores lower than the same photo does, and two plain white objects can
 * both score high. The label says تشابه for that reason.
 */
export function PhotoSearchPanel({ open, onOpenChange, onTextFallback }) {
  const t = useCopy();
  const inputRef = useRef(null);
  const [preview, setPreview] = useState('');
  const [status, setStatus] = useState('idle');
  const [items, setItems] = useState([]);
  const [described, setDescribed] = useState(null);
  const [failure, setFailure] = useState(null);

  // A closed panel forgets the last photo: opening it again is a new question.
  useEffect(() => {
    if (open) return;
    setStatus('idle');
    setItems([]);
    setDescribed(null);
    setFailure(null);
    setPreview('');
  }, [open]);

  async function run(file) {
    setStatus('working');
    setItems([]);
    setDescribed(null);
    setFailure(null);

    try {
      const answer = await searchByImage(file);
      setPreview(answer.preview || '');
      setItems(answer.items);
      setDescribed(answer.described);
      setStatus('done');
    } catch (error) {
      setFailure(describeFailure(error, t));
      setStatus('failed');
    }
  }

  function choose(event) {
    const picked = event.target.files && event.target.files[0];
    // Clearing the field means the same photo picked twice still runs.
    event.target.value = '';
    if (!picked) return;

    if (!picked.type || !picked.type.startsWith('image/')) {
      setFailure({ title: t('photo.failedTitle'), body: t('photo.notImage') });
      setStatus('failed');
      return;
    }
    if (picked.size > PHOTO_MAX_BYTES) {
      setFailure({ title: t('photo.failedTitle'), body: t('photo.tooLarge') });
      setStatus('failed');
      return;
    }

    // The shopper's own photo shows at once, so the wait has something in it;
    // the downscaled copy replaces it when the answer lands.
    previewOf(picked).then(setPreview, () => setPreview(''));
    run(picked);
  }

  const saw = described ? describeWords(described) : '';

  return (
    <Dialog open={open} onOpenChange={onOpenChange} labelledBy="photo-search-title">
      <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
        <DialogTitle
          id="photo-search-title"
          className="flex items-center gap-2 font-head text-[16px] font-bold text-body"
        >
          <Camera className="h-[18px] w-[18px] text-gold-deep" strokeWidth={1.8} aria-hidden="true" />
          {t('photo.title')}
        </DialogTitle>
        <DialogCloseButton />
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          onChange={choose}
          className="sr-only"
          aria-label={t('photo.pick')}
        />

        {status === 'idle' ? (
          <div className="text-center">
            <p className="mx-auto max-w-[46ch] text-[13.5px] leading-relaxed text-muted">
              {t('photo.hint')}
            </p>
            <button
              type="button"
              onClick={() => inputRef.current && inputRef.current.click()}
              className="mt-4 inline-flex items-center gap-2 rounded-sm border border-dashed border-line-strong bg-surface2 px-5 py-3 text-[13.5px] font-bold text-body transition-colors hover:border-gold hover:bg-gold/15"
            >
              <ImagePlus className="h-[18px] w-[18px] text-gold-deep" strokeWidth={1.8} aria-hidden="true" />
              {t('photo.pick')}
            </button>
          </div>
        ) : null}

        {status === 'working' ? (
          <div className="flex flex-col items-center gap-3 py-4">
            {preview ? (
              <img
                src={preview}
                alt=""
                className="h-28 w-28 rounded-md border border-line object-cover"
              />
            ) : null}
            <p className="flex items-center gap-2 text-[13.5px] font-bold text-body">
              <Loader2 className="h-[18px] w-[18px] animate-spin text-gold-deep" aria-hidden="true" />
              {t('photo.working')}
            </p>
          </div>
        ) : null}

        {status === 'done' ? (
          <div>
            <div className="flex items-center justify-between gap-3">
              <p className="text-[13px] font-bold text-body">
                {items.length
                  ? t('photo.results', { count: toDigits(items.length) })
                  : t('photo.none')}
              </p>
              {/* A bordered button with an icon, not a plain pill: beside a
                  results heading a bare pill reads as a label, not as a way to
                  try another photo. */}
              <button
                type="button"
                onClick={() => inputRef.current && inputRef.current.click()}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-sm border border-line-strong bg-surface px-3 py-1.5 text-[12.5px] font-bold text-body transition-colors hover:border-gold hover:bg-gold/15"
              >
                <ImagePlus className="h-[15px] w-[15px] text-gold-deep" strokeWidth={1.9} aria-hidden="true" />
                {t('photo.change')}
              </button>
            </div>

            {saw ? (
              <p className="mt-1 clamp-2 text-[12px] leading-relaxed text-muted">
                {t('photo.saw', { text: saw })}
              </p>
            ) : null}

            {items.length ? (
              <ul className="mt-3 grid grid-cols-2 gap-3 min-[560px]:grid-cols-3">
                {items.map((item, index) => (
                  <li key={(item.card && item.card.id) || index} className="flex flex-col">
                    <ProductCard product={item.card} index={index} />
                    {/* The figure sits under the card, not on the photo: the
                        card's own badge and its buttons own every corner. */}
                    <p className="mt-1.5 shrink-0 text-center font-head text-[11.5px] font-extrabold text-gold-deep">
                      {t('photo.similarity', { percent: toDigits(item.similarity) })}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <button
                type="button"
                onClick={onTextFallback}
                className="mt-4 inline-flex items-center gap-2 rounded-sm bg-gold px-4 py-2.5 text-[13px] font-bold text-ink transition-colors hover:bg-gold-strong"
              >
                <Search className="h-[17px] w-[17px]" strokeWidth={2} aria-hidden="true" />
                {t('photo.textFallback')}
              </button>
            )}
          </div>
        ) : null}

        {status === 'failed' ? (
          <div className="py-2 text-center">
            {preview ? (
              <img
                src={preview}
                alt=""
                className="mx-auto mb-3 h-24 w-24 rounded-md border border-line object-cover"
              />
            ) : null}
            <p className="text-[14px] font-bold text-body">{failure ? failure.title : ''}</p>
            <p className="mx-auto mt-1 max-w-[44ch] text-[13px] leading-relaxed text-muted">
              {failure ? failure.body : ''}
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => inputRef.current && inputRef.current.click()}
                className="inline-flex items-center gap-2 rounded-sm bg-gold px-4 py-2.5 text-[13px] font-bold text-ink transition-colors hover:bg-gold-strong"
              >
                <ImagePlus className="h-[17px] w-[17px]" strokeWidth={1.9} aria-hidden="true" />
                {t('photo.pick')}
              </button>
              <button
                type="button"
                onClick={onTextFallback}
                className="inline-flex items-center gap-2 rounded-sm border border-line-strong px-4 py-2.5 text-[13px] font-bold text-body transition-colors hover:bg-surface2"
              >
                <Search className="h-[17px] w-[17px]" strokeWidth={1.9} aria-hidden="true" />
                {t('photo.textFallback')}
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </Dialog>
  );
}

/** The words the model found, joined for one line under the results. */
function describeWords(described) {
  const parts = [
    described.type,
    ...(described.colors || []),
    described.material,
    described.style,
  ].filter(Boolean);

  return parts.slice(0, 5).join('، ');
}

/**
 * What the panel says when the call fails.
 *
 * The unavailability line is kept for the server not being able to answer: a
 * missing key, a provider outage, a timeout. A photo the server refused to read
 * (a 422) is not that, so it gets its own sentence instead of sending the
 * shopper away believing the shop is broken. The rate limit has its own line
 * because waiting a minute fixes it.
 */
function describeFailure(error, t) {
  const code = (error && error.code) || '';
  const status = (error && error.status) || 0;

  if (status === 401 || code === 'UNAUTHORIZED' || code === 'AUTH_REQUIRED') {
    return { title: t('photo.failedTitle'), body: t('photo.needSignIn') };
  }
  if (status === 429 || code === 'RATE_LIMITED' || code === 'TOO_MANY_REQUESTS') {
    return { title: t('photo.failedTitle'), body: t('photo.busy') };
  }
  if (status === 422 || status === 400 || code === 'VALIDATION_ERROR') {
    return { title: t('photo.badTitle'), body: t('photo.unreadable') };
  }

  return { title: t('photo.failedTitle'), body: t('photo.failedBody') };
}
