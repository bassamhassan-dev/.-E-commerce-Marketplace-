import { ArrowRight, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';

import {
  createSellerProduct,
  loadCategories,
  loadSellerProduct,
  writeProductDescription,
} from '../../../api/seller';
import { useCopy } from '../../../lib/copy';
import { useConfirm } from '../../../stores/confirm';
import { nameOf } from '../../../lib/format';
import { navigate } from '../../../lib/router';
import { Button } from '../../ui/button';
import { Skeleton } from '../../ui/skeleton';
import { Panel } from '../../backoffice/Panel';
import { SellerLayout } from '../SellerLayout';
import { BasicsPanel, categoryOptions } from './BasicsPanel';
import { ImagesPanel } from './ImagesPanel';
import { PublishPanel } from './PublishPanel';
import { VariantsPanel } from './VariantsPanel';
import { Area, Field, Picker } from './fields';
import { Problem } from './problem';
import { WRITE_PROBLEM_COPY, writeProblemFor } from './writeProblem';

const toPiastres = (value) => Math.round(Number(value) * 100);

/** A new product starts as a draft with its name, its category and, if they have it, one variant. */
function NewProduct({ categories }) {
  const t = useCopy();
  const [name, setName] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [sku, setSku] = useState('');
  const [price, setPrice] = useState('');
  const [stock, setStock] = useState('0');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState(null);
  const [writing, setWriting] = useState(false);
  const [writeProblem, setWriteProblem] = useState(false);
  const confirm = useConfirm();

  /* The writing needs a name and a category: the server asks for both, so the
     button waits for them instead of letting the seller press it and be told
     the service is down. */
  const canWrite = Boolean(name.trim() && categoryId) && !writing;

  /* The same control as the edit screen's, on the field the seller is already
     typing in: a new product should not be the one place it is missing. */
  const write = async () => {
    if (description.trim()) {
      const ok = await confirm({
        title: t('bo.ed.replaceAskTitle'),
        body: t('bo.ed.replaceAskBody'),
        confirmLabel: t('bo.ed.replaceConfirm'),
      });
      if (!ok) return;
    }

    setWriting(true);
    setWriteProblem(false);

    try {
      const written = await writeProductDescription({
        name: { ar: name.trim(), ...(nameEn.trim() ? { en: nameEn.trim() } : {}) },
        categoryName: (
          categoryOptions(categories).find((option) => option.id === categoryId)?.label ?? ''
        )
          .replace(/^(— )+/, '')
          .trim(),
        attributes: [],
      });

      setDescription(written.ar);
    } catch (error) {
      setWriteProblem(writeProblemFor(error));
    } finally {
      setWriting(false);
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setProblem(null);

    const variant = {
      sku: sku.trim(),
      price: toPiastres(price),
      stock: Number(stock || 0),
    };

    try {
      const product = await createSellerProduct({
        name: { ar: name.trim(), ...(nameEn.trim() ? { en: nameEn.trim() } : {}) },
        description: { ar: description.trim() },
        categoryId,
        ...(variant.sku ? { variants: [variant] } : {}),
      });

      navigate(`/seller/products/${product.id}`);
    } catch (error) {
      setProblem(error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <SellerLayout
      current="products"
      narrow
      title={t('bo.ed.newProduct')}
      subtitle={t('bo.ed.newSubtitle')}
    >
      <div className="flex w-full flex-col gap-3">
        <button
          type="button"
          onClick={() => navigate('/seller/products')}
          className="inline-flex w-fit items-center gap-1.5 rounded-sm px-1 py-1 font-head text-[12px] font-extrabold text-muted transition-colors hover:text-body"
        >
          <ArrowRight className="h-3.5 w-3.5" strokeWidth={2.2} aria-hidden="true" />
          {t('bo.ed.allProducts')}
        </button>

        <Panel title={t('bo.ed.details')} hint={t('bo.ed.canEditLater')}>
          <form onSubmit={submit} className="flex flex-col gap-3">
            <div className="grid gap-3 min-[720px]:grid-cols-2">
              <Field
                id="new-name-ar"
                label={t('bo.ed.nameAr')}
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder={t('bo.ed.namePlaceholder')}
                required
                minLength={2}
                maxLength={120}
              />
              <Field
                id="new-name-en"
                label={t('bo.ed.nameEn')}
                value={nameEn}
                onChange={(event) => setNameEn(event.target.value)}
                placeholder="Bluetooth headphones"
                maxLength={120}
              />
            </div>

            <div>
              <Area
                id="new-description"
                label={t('bo.ed.descAr')}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder={t('bo.ed.descPlaceholder')}
                required
                minLength={2}
                maxLength={5000}
                labelAction={
                  <Button
                    type="button"
                    variant="quiet"
                    size="sm"
                    disabled={!canWrite}
                    onClick={write}
                    aria-label={t('bo.ed.suggestWithAi')}
                  >
                    <Sparkles className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                    {writing ? t('bo.ed.writing') : t('bo.ed.suggestWithAi')}
                  </Button>
                }
              />
              {writeProblem ? (
                <p className="mt-1.5 text-[11.5px] leading-relaxed text-danger" role="status">
                  {t(WRITE_PROBLEM_COPY[writeProblem] ?? 'bo.ed.writeFailed')}
                </p>
              ) : null}
            </div>

            <Picker
              id="new-category"
              label={t('bo.ed.category')}
              value={categoryId}
              onChange={(event) => setCategoryId(event.target.value)}
              required
            >
              <option value="">{t('bo.ed.pickCategory')}</option>
              {categoryOptions(categories).map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </Picker>

            <div className="grid gap-3 min-[720px]:grid-cols-3">
              <Field
                id="new-sku"
                label={t('bo.ed.firstCode')}
                value={sku}
                onChange={(event) => setSku(event.target.value)}
                placeholder="SKU-1"
                dir="ltr"
                maxLength={40}
              />
              <Field
                id="new-price"
                label={t('bo.ed.priceEgp')}
                value={price}
                onChange={(event) => setPrice(event.target.value)}
                type="number"
                min="0.01"
                step="0.01"
                inputMode="decimal"
                disabled={!sku}
              />
              <Field
                id="new-stock"
                label={t('bo.ed.stockLabel')}
                value={stock}
                onChange={(event) => setStock(event.target.value)}
                type="number"
                min="0"
                step="1"
                inputMode="numeric"
                disabled={!sku}
              />
            </div>

            <p className="text-[11px] leading-relaxed text-muted">
              {t('bo.ed.draftNote')}
            </p>

            <Problem error={problem} />

            <div className="flex items-center gap-2">
              <Button type="submit" size="sm" disabled={busy}>
                {busy ? t('bo.ed.creating') : t('bo.ed.create')}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => navigate('/seller/products')}
                disabled={busy}
              >
                {t('bo.ed.cancel')}
              </Button>
            </div>
          </form>
        </Panel>
      </div>
    </SellerLayout>
  );
}

export function ProductEditorScreen({ productId }) {
  const t = useCopy();
  const [product, setProduct] = useState(null);
  const [categories, setCategories] = useState([]);
  const [error, setError] = useState(null);

  useEffect(() => {
    loadCategories()
      .then(setCategories)
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!productId) return undefined;

    let alive = true;
    setError(null);

    loadSellerProduct(productId)
      .then((next) => {
        if (alive) setProduct(next);
      })
      .catch((problem) => {
        if (alive) setError(problem);
      });

    return () => {
      alive = false;
    };
  }, [productId]);

  if (!productId) return <NewProduct categories={categories} />;

  return (
    <SellerLayout
      current="products"
      title={product ? nameOf(product.name) : t('bo.ed.productTitle')}
      subtitle={t('bo.ed.productSubtitle')}
      action={
        product ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => navigate('/seller/products')}
          >
            {t('bo.ed.allProducts')}
          </Button>
        ) : null
      }
    >
      {error ? (
        <Panel title={t('bo.ed.loadFailed')}>
          <p className="text-[13px] text-muted">{t('bo.ed.loadFailedHint')}</p>
        </Panel>
      ) : !product ? (
        <div className="flex flex-col gap-2">
          {[0, 1, 2].map((key) => (
            <Skeleton key={key} className="h-[120px] w-full rounded-md" />
          ))}
        </div>
      ) : (
        <div className="grid items-start gap-3 min-[1100px]:grid-cols-[1.4fr_1fr]">
          <div className="flex min-w-0 flex-col gap-3">
            <BasicsPanel product={product} categories={categories} onSaved={setProduct} />
            <VariantsPanel product={product} onSaved={setProduct} />
          </div>
          <div className="flex min-w-0 flex-col gap-3">
            <PublishPanel product={product} onSaved={setProduct} />
            <ImagesPanel product={product} onSaved={setProduct} />
          </div>
        </div>
      )}
    </SellerLayout>
  );
}
