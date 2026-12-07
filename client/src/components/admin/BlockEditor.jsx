import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Loader2, Plus, X } from 'lucide-react';

import {
  createBlock,
  listBlocks,
  listPromos,
  loadAdminProducts,
  loadCategoryTree,
  previewBlock,
  updateBlock,
} from '../../api/admin';
import { useToast } from '../../context/ToastContext';
import { adminMessage, fieldErrors } from '../../lib/adminError';
import { useCopy } from '../../lib/copy';
import { nameOf, toDigits } from '../../lib/format';
import { fromLocalInput, toLocalInput } from '../../lib/adminStatus';
import { navigate } from '../../lib/router';
import { Button } from '../ui/button';
import { AdminLayout } from './AdminLayout';
import { Chips, dayInWords, Field, Section, Toggle } from './fields';
import { ResolutionBadge } from './ResolutionBadge';

const MAX_PRODUCTS = 12;

const KINDS = [
  { value: 'products', label: 'bo.ad.be.kindProducts' },
  { value: 'categories', label: 'bo.ad.be.kindCategories' },
  { value: 'stores', label: 'bo.ad.be.kindStores' },
];

const SOURCES = [
  { value: 'query', label: 'bo.ad.bl.rule' },
  { value: 'curated', label: 'bo.ad.bl.curated' },
];

const SORTS = [
  { value: 'newest', label: 'bo.ad.be.sortNewest' },
  { value: 'price_asc', label: 'bo.ad.be.sortPriceAsc' },
  { value: 'price_desc', label: 'bo.ad.be.sortPriceDesc' },
];

const EMPTY = {
  key: '',
  title: { ar: '', en: '' },
  kind: 'products',
  categorySlugs: [],
  source: 'query',
  isActive: true,
  categorySlug: '',
  storeSlug: '',
  minDiscountPercent: '',
  sort: 'newest',
  limit: '',
  productIds: [],
  promoId: '',
  startsAt: '',
  endsAt: '',
};

function localizedPair(value) {
  const ar = (value.ar || '').trim();
  const en = (value.en || '').trim();

  if (!ar) return null;

  return en ? { ar, en } : { ar };
}

function fromRow(row) {
  const query = row.query || {};

  return {
    key: row.key || '',
    title: { ar: (row.title && row.title.ar) || '', en: (row.title && row.title.en) || '' },
    kind: row.kind || 'products',
    categorySlugs: row.categorySlugs || [],
    source: row.source || 'query',
    isActive: row.isActive !== false,
    categorySlug: query.categorySlug || '',
    storeSlug: query.storeSlug || '',
    minDiscountPercent: Number.isFinite(query.minDiscountPercent) ? String(query.minDiscountPercent) : '',
    sort: query.sort || 'newest',
    limit: Number.isFinite(query.limit) ? String(query.limit) : '',
    productIds: row.productIds || [],
    promoId: row.promoId || '',
    startsAt: toLocalInput(row.startsAt),
    endsAt: toLocalInput(row.endsAt),
  };
}

/** Only what was filled in, so the server's defaults do the rest. */
function bodyFrom(form) {
  const body = {
    key: form.key.trim(),
    title: localizedPair(form.title),
    kind: form.kind,
    source: form.source,
    isActive: form.isActive,
    promoId: form.promoId || null,
    startsAt: fromLocalInput(form.startsAt),
    endsAt: fromLocalInput(form.endsAt),
  };

  // A shelf of categories is the tiles themselves: no rule, no product list.
  if (form.kind === 'categories') {
    body.categorySlugs = form.categorySlugs;
    body.query = {};
    return body;
  }

  if (form.source === 'curated') {
    body.productIds = form.productIds;
    return body;
  }

  const query = {};
  if (form.categorySlug) query.categorySlug = form.categorySlug;
  if (form.storeSlug.trim()) query.storeSlug = form.storeSlug.trim();
  if (form.minDiscountPercent !== '') query.minDiscountPercent = Number(form.minDiscountPercent);
  if (form.limit !== '') query.limit = Number(form.limit);
  if (form.sort) query.sort = form.sort;
  body.query = query;

  return body;
}

function flattenCategories(nodes, depth = 0, into = []) {
  for (const node of nodes) {
    into.push({
      slug: node.slug,
      label: `${'— '.repeat(depth)}${nameOf(node.name)}`,
      name: nameOf(node.name),
      depth,
      isActive: node.isActive,
    });
    if (node.children && node.children.length) flattenCategories(node.children, depth + 1, into);
  }

  return into;
}

/**
 * One shelf, with its answer visible while it is being built.
 *
 * The preview strip asks the server the same question the storefront will ask,
 * for a shelf nobody has saved yet: a rule that finds nothing says so before the
 * admin walks away thinking he built something.
 */
export function BlockEditor({ blockId }) {
  const t = useCopy();
  const [form, setForm] = useState(EMPTY);
  const [loading, setLoading] = useState(Boolean(blockId));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [errors, setErrors] = useState({});
  const [promos, setPromos] = useState([]);
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState('');
  const [preview, setPreview] = useState(null);
  const [previewError, setPreviewError] = useState(null);
  const toast = useToast();

  useEffect(() => {
    listPromos()
      .then(setPromos)
      .catch(() => setPromos([]));
    loadCategoryTree()
      .then((tree) => setCategories(flattenCategories(tree)))
      .catch(() => setCategories([]));
    loadAdminProducts()
      .then(setProducts)
      .catch(() => setProducts([]));

    if (!blockId) return;

    listBlocks()
      .then((rows) => {
        const row = rows.find((item) => item.id === blockId);
        if (!row) {
          setError(t('bo.ad.be.missing'));
          return;
        }
        setForm(fromRow(row));
        setPreview(row.resolution);
      })
      .catch((problem) => setError(adminMessage(problem)))
      .finally(() => setLoading(false));
  }, [blockId, t]);

  function update(path, value) {
    setForm((current) => {
      const next = { ...current };
      const parts = path.split('.');
      let cursor = next;

      for (let index = 0; index < parts.length - 1; index += 1) {
        cursor[parts[index]] = { ...cursor[parts[index]] };
        cursor = cursor[parts[index]];
      }
      cursor[parts[parts.length - 1]] = value;

      return next;
    });
  }

  const body = useMemo(() => bodyFrom(form), [form]);
  const readyForPreview =
    form.key.trim().length >= 2 &&
    (form.title.ar || '').trim().length >= 2 &&
    (form.kind === 'categories'
      ? form.categorySlugs.length > 0
      : form.source === 'query' || form.productIds.length > 0);

  useEffect(() => {
    if (!readyForPreview) {
      setPreview(null);
      setPreviewError(null);
      return undefined;
    }

    const timer = setTimeout(() => {
      previewBlock(body)
        .then((resolution) => {
          setPreview(resolution);
          setPreviewError(null);
        })
        .catch((problem) => {
          setPreview(null);
          setPreviewError(adminMessage(problem));
        });
    }, 400);

    return () => clearTimeout(timer);
  }, [body, readyForPreview]);

  const productName = (id) => {
    const found = products.find((item) => item.id === id);
    return found ? nameOf(found.name) : id;
  };

  const results = search.trim()
    ? products
        .filter((item) => {
          const needle = search.trim().toLowerCase();
          return (
            (nameOf(item.name) || '').toLowerCase().includes(needle) ||
            (item.name.en || '').toLowerCase().includes(needle)
          );
        })
        .slice(0, 8)
    : [];

  function addProduct(id) {
    if (form.productIds.includes(id) || form.productIds.length >= MAX_PRODUCTS) return;
    update('productIds', [...form.productIds, id]);
    setSearch('');
  }

  async function save() {
    if (saving) return;

    setSaving(true);
    setError(null);
    setErrors({});

    try {
      if (blockId) await updateBlock(blockId, body);
      else await createBlock(body);

      toast.show(blockId ? t('bo.ad.be.saved') : t('bo.ad.be.added'));
      navigate('/admin/merch/blocks');
    } catch (problem) {
      setErrors(fieldErrors(problem));
      setError(adminMessage(problem));
    } finally {
      setSaving(false);
    }
  }

  return (
    <AdminLayout
      current="blocks"
      title={blockId ? t('bo.ad.be.editTitle') : t('bo.ad.be.newTitle')}
      subtitle={t('bo.ad.be.subtitle')}
      action={
        <Button
          type="button"
          variant="quiet"
          size="sm"
          onClick={() => navigate('/admin/merch/blocks')}
        >
          <ArrowRight className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
          {t('bo.ad.be.back')}
        </Button>
      }
    >
      {loading ? <p className="text-[13px] text-muted">{t('bo.ad.be.loading')}</p> : null}

      {error ? (
        <div className="mb-4 rounded-md border border-danger/40 bg-danger-tint p-4 text-[13px] font-bold text-danger">
          {error}
        </div>
      ) : null}

      {!loading ? (
        <div className="flex flex-col gap-4">
          <Section title={t('bo.ad.be.shelf')} description={t('bo.ad.be.shelfHint')}>
            <Field
              id="key"
              label="key"
              value={form.key}
              onChange={(event) => update('key', event.target.value)}
              placeholder="flash-deals"
              error={errors.key}
              dir="ltr"
            />
            <div className="flex items-center justify-between gap-3 rounded-sm bg-surface2 px-3 py-2.5">
              <div>
                <p className="font-head text-[12.5px] font-extrabold text-body">{t('bo.ad.be.shown')}</p>
                <p className="text-[11.5px] text-muted">{t('bo.ad.be.shownHint')}</p>
              </div>
              <Toggle
                checked={form.isActive}
                onChange={(value) => update('isActive', value)}
                label={t('bo.ad.be.shown')}
              />
            </div>
            <Field
              id="title-ar"
              label={t('bo.ad.be.titleAr')}
              value={form.title.ar}
              onChange={(event) => update('title.ar', event.target.value)}
              error={errors['title.ar']}
            />
            <Field
              id="title-en"
              label={t('bo.ad.be.titleEn')}
              value={form.title.en}
              onChange={(event) => update('title.en', event.target.value)}
              error={errors['title.en']}
              dir="ltr"
            />
            <div className="sm:col-span-2">
              <span className="mb-1.5 block font-head text-[12.5px] font-extrabold text-muted">
                {t('bo.ad.be.holds')}
              </span>
              <Chips
                value={form.kind}
                onChange={(value) => update('kind', value)}
                options={KINDS.map((o) => ({ ...o, label: t(o.label) }))}
                label={t('bo.ad.be.kind')}
              />
            </div>
            {form.kind === 'products' ? (
            <div className="sm:col-span-2">
              <span className="mb-1.5 block font-head text-[12.5px] font-extrabold text-muted">
                {t('bo.ad.be.built')}
              </span>
              <Chips
                value={form.source}
                onChange={(value) => update('source', value)}
                options={SOURCES.map((o) => ({ ...o, label: t(o.label) }))}
                label={t('bo.ad.be.source')}
              />
            </div>
            ) : null}
          </Section>

          {form.kind === 'categories' ? (
            <Section
              title={t('bo.ad.be.sections')}
              description={t('bo.ad.be.sectionsHint')}
            >
              <div className="sm:col-span-2">
                <span className="mb-1.5 block font-head text-[12.5px] font-extrabold text-muted">
                  {t('bo.ad.be.tiles')}
                </span>
                <div className="flex flex-wrap gap-2">
                  {form.categorySlugs.map((slug, index) => (
                    <button
                      key={slug}
                      type="button"
                      onClick={() =>
                        update('categorySlugs', form.categorySlugs.filter((item) => item !== slug))
                      }
                      className="inline-flex min-h-[34px] items-center gap-2 rounded-pill bg-chip-on px-3 font-head text-[12.5px] font-extrabold text-chip-on-text"
                    >
                      <span className="tabular-nums opacity-70">{index + 1}</span>
                      {categories.find((category) => category.slug === slug)?.name || slug}
                      <span aria-hidden="true">×</span>
                    </button>
                  ))}
                </div>
                <p className="mt-2 text-[12.5px] text-muted">{t('bo.ad.be.tilesHint')}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {categories
                    .filter((category) => category.depth === 0)
                    .filter((category) => !form.categorySlugs.includes(category.slug))
                    .map((category) => (
                      <button
                        key={category.slug}
                        type="button"
                        onClick={() =>
                          update('categorySlugs', [...form.categorySlugs, category.slug])
                        }
                        className="min-h-[34px] rounded-pill border border-line bg-chip px-3 font-head text-[12.5px] font-extrabold text-body transition-colors hover:border-line-strong"
                      >
                        {category.name}
                      </button>
                    ))}
                </div>
              </div>
            </Section>
          ) : null}

          {form.kind === 'products' && form.source === 'query' ? (
            <Section title={t('bo.ad.be.rule')} description={t('bo.ad.be.ruleHint')}>
              <div>
                <label
                  htmlFor="categorySlug"
                  className="mb-1.5 block font-head text-[12.5px] font-extrabold text-muted"
                >
                  {t('bo.ad.be.section')}
                </label>
                <select
                  id="categorySlug"
                  value={form.categorySlug}
                  onChange={(event) => update('categorySlug', event.target.value)}
                  className="h-[44px] w-full rounded-sm border border-line bg-surface2 px-3 text-[14px] text-body outline-none focus:border-gold focus:ring-2 focus:ring-gold/25"
                >
                  <option value="">{t('bo.ad.be.allSections')}</option>
                  {categories.map((category) => (
                    <option key={category.slug} value={category.slug}>
                      {category.label}
                    </option>
                  ))}
                </select>
              </div>
              <Field
                id="storeSlug"
                label={t('bo.ad.be.oneStore')}
                value={form.storeSlug}
                onChange={(event) => update('storeSlug', event.target.value)}
                placeholder={t('bo.ad.be.storeSlug')}
                error={errors['query.storeSlug']}
                dir="ltr"
              />
              <Field
                id="minDiscountPercent"
                label={t('bo.ad.be.minDiscount')}
                type="number"
                min="0"
                max="90"
                value={form.minDiscountPercent}
                onChange={(event) => update('minDiscountPercent', event.target.value)}
                error={errors['query.minDiscountPercent']}
                hint={t('bo.ad.be.minDiscountHint')}
              />
              <Field
                id="limit"
                label={t('bo.ad.be.maxProducts')}
                type="number"
                min="1"
                max={MAX_PRODUCTS}
                value={form.limit}
                onChange={(event) => update('limit', event.target.value)}
                error={errors['query.limit']}
              />
              <div className="sm:col-span-2">
                <span className="mb-1.5 block font-head text-[12.5px] font-extrabold text-muted">
                  {t('bo.ad.be.order')}
                </span>
                <Chips
                  value={form.sort}
                  onChange={(value) => update('sort', value)}
                  options={SORTS.map((o) => ({ ...o, label: t(o.label) }))}
                  label={t('bo.ad.be.productOrder')}
                />
              </div>
            </Section>
          ) : (
            <Section
              title={t('bo.ad.be.products')}
              description={t('bo.ad.be.productsHint', { from: toDigits(2), to: toDigits(MAX_PRODUCTS) })}
            >
              <div className="sm:col-span-2">
                <label
                  htmlFor="product-search"
                  className="mb-1.5 block font-head text-[12.5px] font-extrabold text-muted"
                >
                  {t('bo.ad.be.findProduct')}
                </label>
                <input
                  id="product-search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder={t('bo.ad.be.productName')}
                  className="h-[44px] w-full rounded-sm border border-line bg-surface2 px-3.5 text-[14px] text-body outline-none placeholder:text-placeholder focus:border-gold focus:ring-2 focus:ring-gold/25"
                />
                {results.length > 0 ? (
                  <ul className="mt-2 flex flex-col gap-1 rounded-sm border border-line bg-surface p-1">
                    {results.map((item) => (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => addProduct(item.id)}
                          className="flex w-full items-center justify-between gap-2 rounded-xs px-2.5 py-2 text-start text-[12.5px] text-body transition-colors hover:bg-surface2"
                        >
                          <span>{nameOf(item.name)}</span>
                          <Plus className="h-4 w-4 text-muted" strokeWidth={2} aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : null}
                {search.trim() && results.length === 0 ? (
                  <p className="mt-2 text-[11.5px] text-muted">{t('bo.ad.be.noProduct')}</p>
                ) : null}
              </div>

              <div className="sm:col-span-2">
                <p className="mb-1.5 font-head text-[12px] font-extrabold text-muted">
                  {t('bo.ad.be.chosen', { n: form.productIds.length })}
                </p>
                {form.productIds.length === 0 ? (
                  <p className="text-[12px] text-muted">{t('bo.ad.be.noneChosen')}</p>
                ) : (
                  <ul className="flex flex-col gap-1">
                    {form.productIds.map((id, index) => (
                      <li
                        key={id}
                        className="flex items-center justify-between gap-2 rounded-sm border border-line bg-surface2 px-2.5 py-2"
                      >
                        <span className="text-[12.5px] text-body">
                          {index + 1}. {productName(id)}
                        </span>
                        <button
                          type="button"
                          aria-label={t('bo.ad.be.removeProduct')}
                          onClick={() =>
                            update(
                              'productIds',
                              form.productIds.filter((item) => item !== id),
                            )
                          }
                          className="grid h-7 w-7 place-items-center rounded-xs text-muted transition-colors hover:bg-surface hover:text-danger"
                        >
                          <X className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                {errors.productIds ? (
                  <p className="mt-1.5 text-[11.5px] font-bold text-danger">{errors.productIds}</p>
                ) : null}
              </div>
            </Section>
          )}

          <Section title={t('bo.ad.be.card')} description={t('bo.ad.be.cardHint')}>
            <div className="sm:col-span-2">
              <label
                htmlFor="promoId"
                className="mb-1.5 block font-head text-[12.5px] font-extrabold text-muted"
              >
                {t('bo.ad.be.linkedCard')}
              </label>
              <select
                id="promoId"
                value={form.promoId}
                onChange={(event) => update('promoId', event.target.value)}
                className="h-[44px] w-full rounded-sm border border-line bg-surface2 px-3 text-[14px] text-body outline-none focus:border-gold focus:ring-2 focus:ring-gold/25"
              >
                <option value="">{t('bo.ad.be.noCard')}</option>
                {promos.map((promo) => (
                  <option key={promo.id} value={promo.id}>
                    {promo.title.ar}
                    {promo.isActive ? '' : t('bo.ad.be.cardOff')}
                  </option>
                ))}
              </select>
              {errors.promoId ? (
                <p className="mt-1.5 text-[11.5px] font-bold text-danger">{errors.promoId}</p>
              ) : null}
            </div>
          </Section>

          <Section title={t('bo.ad.be.window')} description={t('bo.ad.be.windowHint')}>
            <Field
              id="startsAt"
              echo={dayInWords(form.startsAt, t('bo.ad.be.dayStarts'))}
              label={t('bo.ad.be.starts')}
              type="datetime-local"
              value={form.startsAt}
              onChange={(event) => update('startsAt', event.target.value)}
              error={errors.startsAt}
            />
            <Field
              id="endsAt"
              echo={dayInWords(form.endsAt, t('bo.ad.be.dayEnds'))}
              label={t('bo.ad.be.ends')}
              type="datetime-local"
              value={form.endsAt}
              onChange={(event) => update('endsAt', event.target.value)}
              error={errors.endsAt}
              hint={t('bo.ad.be.endsHint')}
            />
          </Section>

          <section className="rounded-md border border-line bg-surface p-4 shadow-1">
            <h2 className="font-head text-[13.5px] font-extrabold text-body">{t('bo.ad.be.preview')}</h2>
            {!readyForPreview ? (
              <p className="mt-2 text-[12px] text-muted">
                {t('bo.ad.be.previewHint')}
              </p>
            ) : previewError ? (
              <p className="mt-2 text-[12px] font-bold text-danger">{previewError}</p>
            ) : preview ? (
              <div className="mt-2">
                <ResolutionBadge resolution={preview} verbose />
                {preview.renders ? (
                  <p className="mt-1.5 text-[11.5px] text-muted">
                    {t('bo.ad.be.previewNow')}
                  </p>
                ) : null}
              </div>
            ) : (
              <p className="mt-2 text-[12px] text-muted">{t('bo.ad.be.calculating')}</p>
            )}
          </section>

          <div className="sticky bottom-3 flex flex-wrap items-center justify-between gap-3 rounded-md border border-line bg-surface p-3 shadow-2">
            <p className="text-[11.5px] text-muted">{t('bo.ad.be.saveHint')}</p>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="quiet"
                size="sm"
                onClick={() => navigate('/admin/merch/blocks')}
                disabled={saving}
              >
                {t('bo.ad.be.cancel')}
              </Button>
              <Button type="button" size="sm" onClick={save} disabled={saving}>
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2} aria-hidden="true" />
                ) : null}
                {t('bo.ad.be.save')}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </AdminLayout>
  );
}
