import { CircleCheck, CircleSlash } from 'lucide-react';
import { useState } from 'react';

import { publishSellerProduct, unpublishSellerProduct } from '../../../api/seller';
import { arabicCount } from '../../../lib/format';
import { cn } from '../../../lib/utils';
import { Button } from '../../ui/button';
import { Panel } from '../../backoffice/Panel';
import { Problem } from './problem';

const STATUS = {
  published: { label: 'منشور', tone: 'border-link/30 bg-link-tint text-link-deep' },
  draft: { label: 'مسودة', tone: 'border-line bg-surface2 text-muted' },
  hidden: { label: 'مخفي', tone: 'border-danger/35 bg-danger-tint text-danger' },
};

/**
 * The same gate the server applies before publishing, said in the seller's
 * words, so the button is never refused for a reason the screen did not show.
 */
function checksFor(product) {
  const active = product.variants.filter((variant) => variant.isActive);

  return [
    { ok: product.images.length > 0, label: 'صورة واحدة على الأقل' },
    { ok: active.length > 0, label: 'خيار واحد على الأقل متاح للبيع' },
    {
      ok: active.length > 0 && active.every((variant) => variant.sku && variant.price > 0),
      label: 'كل خيار ليه كود وسعر أكبر من صفر',
    },
    {
      ok: active.every(
        (variant) => !variant.compareAtPrice || variant.compareAtPrice > variant.price,
      ),
      label: 'السعر قبل الخصم أعلى من السعر',
    },
    { ok: Boolean(product.categoryId), label: 'الفئة متحددة' },
  ];
}

export function PublishPanel({ product, onSaved }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState(null);

  const checks = checksFor(product);
  const ready = checks.every((check) => check.ok);
  const meta = STATUS[product.status] ?? STATUS.draft;

  const run = async () => {
    setBusy(true);
    setProblem(null);

    try {
      onSaved(
        product.status === 'published'
          ? await unpublishSellerProduct(product.id)
          : await publishSellerProduct(product.id),
      );
    } catch (error) {
      setProblem(error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Panel
      title="النشر"
      hint="النشر مباشر: أول ما الشروط تكتمل، المنتج يظهر في المتجر."
      action={
        <span
          className={cn(
            'rounded-pill border px-2.5 py-1 font-head text-[11px] font-extrabold',
            meta.tone,
          )}
        >
          {meta.label}
        </span>
      }
    >
      <div className="flex flex-col gap-2.5">
        <ul className="flex flex-col gap-1.5">
          {checks.map((check) => (
            <li key={check.label} className="flex items-center gap-2 text-[12px]">
              {check.ok ? (
                <CircleCheck
                  className="h-3.5 w-3.5 shrink-0 text-link-deep"
                  strokeWidth={2.4}
                  aria-hidden="true"
                />
              ) : (
                <CircleSlash
                  className="h-3.5 w-3.5 shrink-0 text-muted"
                  strokeWidth={2.4}
                  aria-hidden="true"
                />
              )}
              <span className={check.ok ? 'text-body' : 'text-muted'}>{check.label}</span>
            </li>
          ))}
        </ul>

        {product.status === 'hidden' ? (
          <p className="text-[11.5px] leading-relaxed text-danger">
            الإدارة شالت المنتج من المتجر
            {product.hiddenReason ? `: ${product.hiddenReason}` : '.'} مينفعش تنشره تاني لوحدك.
          </p>
        ) : (
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant={product.status === 'published' ? 'outline' : 'gold'}
              disabled={busy || (product.status === 'draft' && !ready)}
              onClick={run}
            >
              {busy
                ? 'بننفّذ…'
                : product.status === 'published'
                  ? 'شيله من المتجر'
                  : 'انشر المنتج'}
            </Button>
            {product.status === 'draft' && !ready ? (
              <p className="text-[11px] text-muted">
                {`كمّل ${arabicCount(checks.filter((check) => !check.ok).length, {
                  one: 'شرط واحد',
                  two: 'شرطين',
                  few: 'شروط',
                  many: 'شرط',
                })} عشان تقدر تنشر.`}
              </p>
            ) : null}
          </div>
        )}

        <Problem error={problem} />
      </div>
    </Panel>
  );
}
