import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';

import { addSellerVariant, removeSellerVariant, updateSellerVariant } from '../../../api/seller';
import { useCopy } from '../../../lib/copy';
import { formatCount, formatMoney } from '../../../lib/format';
import { Button } from '../../ui/button';
import { Panel } from '../../backoffice/Panel';
import { Field } from './fields';
import { Problem } from './problem';

/** The form works in pounds, the API in piastres: two conversions, in one place. */
const toPounds = (piastres) => (piastres == null ? '' : String(piastres / 100));
const toPiastres = (value) => Math.round(Number(value) * 100);

function attributesText(attributes) {
  const rows = Object.entries(attributes ?? {});
  if (rows.length === 0) return null;

  return rows.map(([key, value]) => `${key}: ${value}`).join(' · ');
}

function VariantForm({ variant, submitLabel, busy, onSubmit, onCancel }) {
  const t = useCopy();
  const [sku, setSku] = useState(variant?.sku ?? '');
  const [price, setPrice] = useState(toPounds(variant?.price));
  const [compareAt, setCompareAt] = useState(toPounds(variant?.compareAtPrice));
  const [stock, setStock] = useState(String(variant?.stock ?? 0));
  const [isActive, setIsActive] = useState(variant?.isActive ?? true);
  const [attributes, setAttributes] = useState(
    Object.entries(variant?.attributes ?? {}).map(([key, value]) => ({ key, value })),
  );

  const submit = (event) => {
    event.preventDefault();

    const body = {
      sku: sku.trim(),
      price: toPiastres(price),
      stock: Number(stock || 0),
      isActive,
    };

    if (compareAt.trim()) body.compareAtPrice = toPiastres(compareAt);

    const pairs = attributes
      .map((row) => [row.key.trim(), row.value.trim()])
      .filter(([key, value]) => key && value);

    if (pairs.length > 0) body.attributes = Object.fromEntries(pairs);

    onSubmit(body);
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-2.5 rounded-md border border-line bg-surface2 p-3">
      <div className="grid gap-2.5 min-[720px]:grid-cols-2">
        <Field
          id="variant-sku"
          label={t('bo.var.sku')}
          value={sku}
          onChange={(event) => setSku(event.target.value)}
          placeholder="SKU-1"
          dir="ltr"
          required
          minLength={2}
          maxLength={40}
          hint={t('bo.var.skuHint')}
        />
        <Field
          id="variant-stock"
          label={t('bo.ed.stockLabel')}
          value={stock}
          onChange={(event) => setStock(event.target.value)}
          type="number"
          min="0"
          step="1"
          inputMode="numeric"
          required
        />
        <Field
          id="variant-price"
          label={t('bo.ed.priceEgp')}
          value={price}
          onChange={(event) => setPrice(event.target.value)}
          type="number"
          min="0.01"
          step="0.01"
          inputMode="decimal"
          required
        />
        <Field
          id="variant-compare"
          label={t('bo.var.compare')}
          value={compareAt}
          onChange={(event) => setCompareAt(event.target.value)}
          type="number"
          min="0.01"
          step="0.01"
          inputMode="decimal"
          hint={t('bo.var.compareHint')}
        />
      </div>

      <div>
        <p className="mb-1.5 font-head text-[12px] font-extrabold text-muted">
          {t('bo.var.attrs')}
        </p>
        <div className="flex flex-col gap-1.5">
          {attributes.map((row, index) => (
            <div key={index} className="flex items-center gap-1.5">
              <input
                value={row.key}
                onChange={(event) =>
                  setAttributes((current) =>
                    current.map((item, at) =>
                      at === index ? { ...item, key: event.target.value } : item,
                    ),
                  )
                }
                placeholder={t('bo.var.attrPlaceholder')}
                aria-label={t('bo.var.attrNameAria', { n: index + 1 })}
                className="h-[38px] w-[130px] rounded-sm border border-line bg-surface px-2.5 text-[12.5px] text-body outline-none focus:border-gold"
              />
              <input
                value={row.value}
                onChange={(event) =>
                  setAttributes((current) =>
                    current.map((item, at) =>
                      at === index ? { ...item, value: event.target.value } : item,
                    ),
                  )
                }
                placeholder="M"
                aria-label={t('bo.var.attrValueAria', { n: index + 1 })}
                className="h-[38px] w-[130px] rounded-sm border border-line bg-surface px-2.5 text-[12.5px] text-body outline-none focus:border-gold"
              />
              <button
                type="button"
                onClick={() => setAttributes((current) => current.filter((_, at) => at !== index))}
                aria-label={t('bo.var.removeAttr')}
                className="rounded-sm p-1.5 text-muted transition-colors hover:text-danger"
              >
                <Trash2 className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
              </button>
            </div>
          ))}
          {attributes.length < 3 ? (
            <button
              type="button"
              onClick={() => setAttributes((current) => [...current, { key: '', value: '' }])}
              className="inline-flex w-fit items-center gap-1 rounded-sm px-1 py-1 font-head text-[11.5px] font-extrabold text-link-deep transition-colors hover:text-body"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={2.4} aria-hidden="true" />
              {t('bo.var.addAttr')}
            </button>
          ) : null}
        </div>
      </div>

      <label className="flex w-fit cursor-pointer items-center gap-2 text-[12px] text-body">
        <input
          type="checkbox"
          checked={isActive}
          onChange={(event) => setIsActive(event.target.checked)}
          className="h-4 w-4 accent-[var(--gold)]"
        />
        {t('bo.var.active')}
      </label>

      <div className="flex items-center gap-2">
        <Button type="submit" size="sm" disabled={busy}>
          {busy ? t('bo.set.saving') : submitLabel}
        </Button>
        {onCancel ? (
          <Button type="button" size="sm" variant="outline" onClick={onCancel} disabled={busy}>
            {t('bo.var.cancel')}
          </Button>
        ) : null}
      </div>
    </form>
  );
}

export function VariantsPanel({ product, onSaved }) {
  const t = useCopy();
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [confirmId, setConfirmId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState(null);

  const run = async (action) => {
    setBusy(true);
    setProblem(null);

    try {
      onSaved(await action());
      setAdding(false);
      setEditingId(null);
      setConfirmId(null);
    } catch (error) {
      setProblem(error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Panel
      title={t('bo.var.title')}
      hint={t('bo.var.hint', { count: t('bo.count.options', { count: 30 }) })}
      action={
        !adding && product.variants.length < 30 ? (
          <Button type="button" size="sm" variant="outline" onClick={() => setAdding(true)}>
            <Plus className="h-4 w-4" strokeWidth={2.4} aria-hidden="true" />
            {t('bo.var.new')}
          </Button>
        ) : null
      }
    >
      <div className="flex flex-col gap-2.5">
        {product.variants.length === 0 ? (
          <p className="text-[12.5px] text-muted">
            {t('bo.var.empty')}
          </p>
        ) : (
          <ul className="flex flex-col">
            {product.variants.map((variant) => {
              const attributes = attributesText(variant.attributes);
              const editing = editingId === variant.id;

              return (
                <li key={variant.id} className="border-b border-line py-2.5 last:border-0">
                  {editing ? (
                    <VariantForm
                      variant={variant}
                      submitLabel={t('bo.var.saveVariant')}
                      busy={busy}
                      onSubmit={(body) =>
                        run(() => updateSellerVariant(product.id, variant.id, body))
                      }
                      onCancel={() => setEditingId(null)}
                    />
                  ) : (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                      <div className="min-w-0 flex-1">
                        <p className="font-head text-[12.5px] font-extrabold text-body" dir="ltr">
                          {variant.sku}
                        </p>
                        <p className="mt-0.5 truncate text-[11px] text-muted">
                          {attributes ?? t('bo.var.noAttrs')}
                          <span className="text-line-strong"> · </span>
                          {formatMoney({ amount: variant.price })}
                          {variant.compareAtPrice ? (
                            <span className="text-muted">
                              {' '}
                              {t('bo.var.compareLine', {
                                amount: formatMoney({ amount: variant.compareAtPrice }),
                              })}
                            </span>
                          ) : null}
                        </p>
                      </div>

                      <p className="shrink-0 font-head text-[11.5px] font-extrabold text-body">
                        {t('bo.prod.inStock', { n: formatCount(variant.stock) })}
                      </p>

                      <span
                        className={
                          variant.isActive
                            ? 'shrink-0 rounded-pill border border-link/30 bg-link-tint px-2 py-0.5 font-head text-[10px] font-extrabold text-link-deep'
                            : 'shrink-0 rounded-pill border border-line bg-surface2 px-2 py-0.5 font-head text-[10px] font-extrabold text-muted'
                        }
                      >
                        {variant.isActive ? t('bo.var.on') : t('bo.var.off')}
                      </span>

                      {confirmId === variant.id ? (
                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => run(() => removeSellerVariant(product.id, variant.id))}
                            className="font-head text-[11px] font-extrabold text-danger"
                          >
                            {t('bo.var.confirmDelete')}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmId(null)}
                            className="font-head text-[11px] font-extrabold text-muted"
                          >
                            {t('bo.var.keep')}
                          </button>
                        </div>
                      ) : (
                        <div className="flex shrink-0 items-center gap-1">
                          <Button
                            type="button"
                            size="sm"
                            variant="quiet"
                            onClick={() => setEditingId(variant.id)}
                          >
                            {t('bo.var.edit')}
                          </Button>
                          <button
                            type="button"
                            onClick={() => setConfirmId(variant.id)}
                            aria-label={t('bo.var.deleteAria', { sku: variant.sku })}
                            className="rounded-sm p-1.5 text-muted transition-colors hover:text-danger"
                          >
                            <Trash2 className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {adding ? (
          <VariantForm
            submitLabel={t('bo.var.add')}
            busy={busy}
            onSubmit={(body) => run(() => addSellerVariant(product.id, body))}
            onCancel={() => setAdding(false)}
          />
        ) : null}

        <Problem error={problem} />
      </div>
    </Panel>
  );
}
