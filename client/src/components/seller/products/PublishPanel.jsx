import { CircleCheck, CircleSlash } from 'lucide-react';
import { useState } from 'react';

import { publishSellerProduct, unpublishSellerProduct } from '../../../api/seller';
import { useCopy } from '../../../lib/copy';
import { cn } from '../../../lib/utils';
import { Button } from '../../ui/button';
import { Panel } from '../../backoffice/Panel';
import { Problem } from './problem';

const STATUS = {
  published: { label: 'bo.prod.status.published', tone: 'border-link/30 bg-link-tint text-link-deep' },
  draft: { label: 'bo.prod.status.draft', tone: 'border-line bg-surface2 text-muted' },
  hidden: { label: 'bo.prod.status.hidden', tone: 'border-danger/35 bg-danger-tint text-danger' },
};

/**
 * The same gate the server applies before publishing, said in the seller's
 * words, so the button is never refused for a reason the screen did not show.
 */
function checksFor(product) {
  const active = product.variants.filter((variant) => variant.isActive);

  return [
    { ok: product.images.length > 0, label: 'bo.pub.check.image' },
    { ok: active.length > 0, label: 'bo.pub.check.variant' },
    {
      ok: active.length > 0 && active.every((variant) => variant.sku && variant.price > 0),
      label: 'bo.pub.check.codes',
    },
    {
      ok: active.every(
        (variant) => !variant.compareAtPrice || variant.compareAtPrice > variant.price,
      ),
      label: 'bo.pub.check.compare',
    },
    { ok: Boolean(product.categoryId), label: 'bo.pub.check.category' },
  ];
}

export function PublishPanel({ product, onSaved }) {
  const t = useCopy();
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
      title={t('bo.pub.title')}
      hint={t('bo.pub.hint')}
      action={
        <span
          className={cn(
            'rounded-pill border px-2.5 py-1 font-head text-[11px] font-extrabold',
            meta.tone,
          )}
        >
          {t(meta.label)}
        </span>
      }
    >
      <div className="flex flex-col gap-2.5">
        <ul className="flex flex-col gap-1.5">
          {checks.map((check) => (
            <li key={t(check.label)} className="flex items-center gap-2 text-[12px]">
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
              <span className={check.ok ? 'text-body' : 'text-muted'}>{t(check.label)}</span>
            </li>
          ))}
        </ul>

        {product.status === 'hidden' ? (
          <p className="text-[11.5px] leading-relaxed text-danger">
            {t('bo.pub.cannot', {
              prefix: `${t('bo.pub.hiddenByAdmin')}${
                product.hiddenReason ? `: ${product.hiddenReason}` : '.'
              }`,
            })}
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
                ? t('bo.pub.working')
                : product.status === 'published'
                  ? t('bo.pub.unpublish')
                  : t('bo.pub.publish')}
            </Button>
            {product.status === 'draft' && !ready ? (
              <p className="text-[11px] text-muted">
                {t('bo.pub.missing', {
                  count: t('bo.count.conditions', {
                    count: checks.filter((check) => !check.ok).length,
                  }),
                })}
              </p>
            ) : null}
          </div>
        )}

        <Problem error={problem} />
      </div>
    </Panel>
  );
}
