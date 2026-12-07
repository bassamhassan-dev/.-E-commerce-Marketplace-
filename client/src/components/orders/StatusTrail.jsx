import { Check, PackageCheck, Truck, X } from 'lucide-react';

import { TRAIL, formatDateTime, statusInfo } from '../../lib/orderStatus';
import { cn } from '../../lib/utils';

/**
 * The order's own journey, drawn from the transitions the server recorded.
 *
 * Nothing here is invented: a step is reached when a transition to it exists in
 * the timeline, and it carries the time that transition happened. A cancelled
 * or failed order says so at the end instead of pretending the last steps ran.
 */
export function StatusTrail({ order }) {
  const reached = new Map();
  for (const entry of order.timeline ?? []) {
    if (entry.to && !reached.has(entry.to)) reached.set(entry.to, entry.at);
  }

  const current = statusInfo(order.status);
  const stopped = ['cancelled', 'delivery_failed', 'returned'].includes(order.status);

  return (
    <section
      aria-labelledby="trail-title"
      className="rounded-lg border border-line bg-surface p-5 shadow-1 max-[560px]:p-4"
    >
      <h2 id="trail-title" className="mb-4 font-head text-[16px] font-extrabold">
        الطلب فين دلوقتي
      </h2>

      <ol className="grid grid-cols-5 gap-2 max-[760px]:grid-cols-1 max-[760px]:gap-0">
        {TRAIL.map((step, index) => {
          const info = statusInfo(step.status);
          const done = current.step > info.step || (current.step === info.step && !stopped);
          const isCurrent = current.step === info.step && !stopped;
          const at = reached.get(step.status);

          return (
            <li
              key={step.status}
              className="relative flex flex-col items-center gap-2 text-center max-[760px]:flex-row max-[760px]:items-start max-[760px]:gap-3 max-[760px]:pb-5 max-[760px]:text-start"
            >
              <span
                className={cn(
                  'grid h-9 w-9 shrink-0 place-items-center rounded-full border-2 transition-colors',
                  done ? 'border-gold bg-gold text-ink' : 'border-line bg-surface2 text-muted',
                  isCurrent && 'shadow-gold',
                )}
                aria-hidden="true"
              >
                {done ? (
                  <Check className="h-4 w-4" strokeWidth={3} />
                ) : (
                  <span className="h-2 w-2 rounded-full bg-line-strong" />
                )}
              </span>
              <span className="min-w-0">
                <span
                  className={cn(
                    'block font-head text-[12.5px] font-extrabold',
                    done ? 'text-body' : 'text-muted',
                  )}
                >
                  {step.label}
                </span>
                <span className="block text-[11px] text-muted">
                  {at ? formatDateTime(at) : done ? '' : 'لسه'}
                </span>
              </span>
              {index < TRAIL.length - 1 ? (
                <span
                  className={cn(
                    'absolute start-1/2 top-4 hidden h-0.5 w-full -translate-y-1/2 min-[761px]:block',
                    done ? 'bg-gold' : 'bg-line',
                  )}
                  aria-hidden="true"
                />
              ) : null}
            </li>
          );
        })}
      </ol>

      {stopped ? (
        <p
          className={cn(
            'mt-4 flex items-center gap-2 rounded-sm px-3 py-2 text-[13px] font-bold',
            order.status === 'returned' ? 'bg-surface2 text-muted' : 'bg-danger-tint text-danger',
          )}
        >
          <X className="h-4 w-4" strokeWidth={2.4} aria-hidden="true" />
          {order.status === 'cancelled'
            ? 'الطلب اتلغى، ولو دفع حاجة هترجع لك.'
            : order.status === 'delivery_failed'
              ? 'محاولة التسليم ما نجحتش، وشركة الشحن هتتواصل معاك تاني.'
              : 'الطلب رجع للمتجر.'}
        </p>
      ) : null}

      {order.status === 'shipped' ? (
        <p className="mt-4 flex items-center gap-2 rounded-sm bg-link-tint px-3 py-2 text-[13px] font-bold text-link-deep">
          <Truck className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
          الطلب مع شركة الشحن، وتقدر تتابع الشحنة من تحت.
        </p>
      ) : null}

      {order.status === 'delivered' ? (
        <p className="mt-4 flex items-center gap-2 rounded-sm bg-gold-tint px-3 py-2 text-[13px] font-bold text-gold-deep">
          <PackageCheck className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
          وصل الطلب. لو حابب، قيّمه من تحت عشان تساعد اللي جاي.
        </p>
      ) : null}
    </section>
  );
}
