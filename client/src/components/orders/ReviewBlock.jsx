import { useEffect, useState } from 'react';
import { Star } from 'lucide-react';

import { createReview, updateReview } from '../../api/account';
import { useToast } from '../../context/ToastContext';
import { formatDate } from '../../lib/orderStatus';
import { cn } from '../../lib/utils';
import { Button } from '../ui/button';

const RATINGS = [1, 2, 3, 4, 5];
const MAX_COMMENT = 1000;

function Stars({ value, onChange, size = 'md' }) {
  const className = size === 'sm' ? 'h-[15px] w-[15px]' : 'h-6 w-6';

  if (!onChange) {
    return (
      <span className="inline-flex gap-0.5" aria-label={`${value} من ٥ نجوم`}>
        {RATINGS.map((star) => (
          <Star
            key={star}
            className={cn(
              className,
              star <= value ? 'fill-gold text-gold' : 'fill-line-strong text-line-strong',
            )}
            strokeWidth={0}
            aria-hidden="true"
          />
        ))}
      </span>
    );
  }

  return (
    <div role="radiogroup" aria-label="تقييم الطلب" className="inline-flex gap-1">
      {RATINGS.map((star) => (
        <button
          key={star}
          type="button"
          role="radio"
          aria-checked={value === star}
          aria-label={`${star} من ٥`}
          onClick={() => onChange(star)}
          className="rounded-xs p-0.5 transition-transform duration-150 hover:scale-110"
        >
          <Star
            className={cn(
              className,
              star <= value ? 'fill-gold text-gold' : 'fill-line-strong text-line-strong',
            )}
            strokeWidth={0}
            aria-hidden="true"
          />
        </button>
      ))}
    </div>
  );
}

/**
 * The buyer's rating and comment on one order.
 *
 * It sits under the order because that is what is being rated: the order, once
 * it arrived. One review per order, editable after the fact, and never offered
 * before the parcel is delivered - a rating written before the goods arrive is a
 * rating of the delivery date, not of what was bought.
 */
export function ReviewBlock({ order, onSaved }) {
  const { show } = useToast();
  const [editing, setEditing] = useState(false);
  const [rating, setRating] = useState(order.review?.rating ?? 5);
  const [comment, setComment] = useState(order.review?.comment ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    setRating(order.review?.rating ?? 5);
    setComment(order.review?.comment ?? '');
    setEditing(false);
    setError(null);
  }, [order.review]);

  const open = order.review ? editing : order.reviewable;

  async function submit(event) {
    event.preventDefault();
    if (saving) return;

    setSaving(true);
    setError(null);

    try {
      const body = { rating, comment: comment.trim() || undefined };

      if (order.review) await updateReview(order.review.id, body);
      else await createReview({ orderId: order.id, ...body });

      show(order.review ? 'اتحدّث تقييمك' : 'شكرًا لتقييمك');
      setEditing(false);
      onSaved();
    } catch (failure) {
      setError(failure.message || 'ما قدرناش نحفظ التقييم، جرّب تاني.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section
      aria-labelledby="review-title"
      className="rounded-lg border border-line bg-surface p-5 shadow-1 max-[560px]:p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="review-title" className="font-head text-[16px] font-extrabold">
          تقييمك للطلب
        </h2>
        {order.review && !editing ? (
          <Button variant="quiet" size="sm" onClick={() => setEditing(true)}>
            عدّل التقييم
          </Button>
        ) : null}
      </div>

      {order.review && !editing ? (
        <div className="mt-3">
          <div className="flex items-center gap-2">
            <Stars value={order.review.rating} />
            <span className="text-[12.5px] text-muted">
              {formatDate(order.review.createdAt)}
              {order.review.editedAt ? ' — اتعدّل' : ''}
            </span>
          </div>
          {order.review.comment ? (
            <p className="mt-2 max-w-[70ch] text-[14px] leading-[1.9] text-body">
              {order.review.comment}
            </p>
          ) : (
            <p className="mt-2 text-[13px] text-muted">قيّمت بالنجوم من غير تعليق.</p>
          )}
          {order.review.status === 'hidden' ? (
            <p className="mt-2 rounded-sm bg-surface2 px-3 py-2 text-[12.5px] text-muted">
              التقييم ده متشال من العرض العام، وباقي عندك زي ما هو.
            </p>
          ) : null}
        </div>
      ) : open ? (
        <form className="mt-3" onSubmit={submit}>
          <div className="flex flex-wrap items-center gap-3">
            <Stars value={rating} onChange={setRating} />
            <span className="text-[13px] font-bold text-muted">{rating} من ٥</span>
          </div>

          <label htmlFor="review-comment" className="mt-3 block text-[13px] font-bold text-muted">
            اكتب رأيك (اختياري)
          </label>
          <textarea
            id="review-comment"
            value={comment}
            onChange={(event) => setComment(event.target.value.slice(0, MAX_COMMENT))}
            rows={4}
            placeholder="إيه اللي عجبك؟ وإيه اللي كان ممكن يبقى أحسن؟"
            className="mt-1.5 w-full resize-y rounded-sm border border-line bg-surface2 px-3 py-2.5 text-[14px] leading-[1.8] text-body outline-none transition-colors placeholder:text-placeholder focus:border-line-strong"
          />
          <div className="mt-1 flex items-center justify-between text-[11.5px] text-muted">
            <span>{comment.length} / {MAX_COMMENT}</span>
            {order.review ? (
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="font-bold text-link-text hover:underline"
              >
                إلغاء
              </button>
            ) : null}
          </div>

          {error ? (
            <p role="alert" className="mt-2 rounded-sm bg-danger-tint px-3 py-2 text-[13px] font-bold text-danger">
              {error}
            </p>
          ) : null}

          <Button type="submit" className="mt-3" disabled={saving}>
            {saving ? 'بنحفظ…' : order.review ? 'احفظ التعديل' : 'ابعت التقييم'}
          </Button>
        </form>
      ) : (
        <p className="mt-2 text-[13.5px] leading-[1.8] text-muted">
          هتقدر تقيّم الطلب وتكتب تعليق أول ما يوصل. التقييم بيبان لأصحاب المتجر ومش بيغيّر حاجة في
          الطلب.
        </p>
      )}
    </section>
  );
}
