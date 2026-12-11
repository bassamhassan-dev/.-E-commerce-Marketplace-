import { Boxes, Eye, EyeOff, PackageSearch, Pencil, Plus, Search } from 'lucide-react';
import { useEffect, useState } from 'react';

import {
  loadSellerProducts,
  publishSellerProduct,
  setSellerStock,
  unpublishSellerProduct,
} from '../../../api/seller';
import { useCopy } from '../../../lib/copy';
import { useConfirm } from '../../../stores/confirm';
import { formatCount, formatMoney, nameOf } from '../../../lib/format';
import { cn } from '../../../lib/utils';
import { navigate } from '../../../lib/router';
import { Button } from '../../ui/button';
import { Skeleton } from '../../ui/skeleton';
import { Empty, Panel } from '../../backoffice/Panel';
import { SellerLayout } from '../SellerLayout';
import { imageUrl } from '../../../lib/image';
import { sellerMessage } from '../../../lib/sellerError';

/** The three states a listing can be in, in the words the admin catalogue uses. */
const STATUS = {
  published: {
    label: 'bo.prod.status.published',
    tone: 'border-link/30 bg-link-tint text-link-deep',
  },
  draft: { label: 'bo.prod.status.draft', tone: 'border-line bg-surface2 text-muted' },
  hidden: { label: 'bo.prod.status.hidden', tone: 'border-danger/35 bg-danger-tint text-danger' },
};

const FILTERS = [
  { key: 'all', label: 'bo.filter.all' },
  { key: 'published', label: 'bo.prod.status.published' },
  { key: 'draft', label: 'bo.prod.status.draft' },
  { key: 'hidden', label: 'bo.prod.status.hidden' },
];

/** Where the dashboard's own stock warning starts counting from. */
const LOW = 5;

/** What is actually on the shelf: the live variants only. */
function stockOf(product) {
  return product.variants.reduce(
    (total, variant) => (variant.isActive === false ? total : total + (variant.stock ?? 0)),
    0,
  );
}

/** The API sends prices in piastres; `formatMoney` wants the money shape. */
function PriceLine({ price }) {
  const from = formatMoney({ amount: price.from }, { compact: true });

  if (price.from === price.to) return <>{from}</>;

  return (
    <>
      {from}
      <span className="text-muted"> — </span>
      {formatMoney({ amount: price.to }, { compact: true })}
    </>
  );
}

function Thumb({ product }) {
  const image = product.images?.[0];

  return (
    <span className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-sm border border-line bg-surface2 max-[560px]:col-start-1 max-[560px]:row-span-2 max-[560px]:h-10 max-[560px]:w-10">
      {image?.url ? (
        <img
          src={imageUrl(image.url, 'thumb')}
          alt={image.alt ?? ''}
          loading="lazy"
          className="h-full w-full object-cover"
        />
      ) : (
        <Boxes className="h-4 w-4 text-muted" strokeWidth={2} aria-hidden="true" />
      )}
    </span>
  );
}

/** Stock is the one number that stops a sale, so it is changed on the row itself. */
function StockEditor({ product, onSaved }) {
  const t = useCopy();
  const [draft, setDraft] = useState({});
  const [saving, setSaving] = useState(null);
  const [problem, setProblem] = useState(null);

  const save = async (variant) => {
    const value = draft[variant.id] ?? String(variant.stock ?? 0);
    setSaving(variant.id);
    setProblem(null);

    try {
      onSaved(await setSellerStock(product.id, variant.id, Number(value)));
    } catch (error) {
      setProblem(sellerMessage(error, t, 'bo.prod.inventoryFailed'));
    } finally {
      setSaving(null);
    }
  };

  return (
    <div className="mb-3 rounded-md border border-line bg-surface2 p-2.5">
      <p className="font-head text-[11.5px] font-extrabold text-body">{t('bo.prod.stock')}</p>

      <ul className="mt-1.5 flex flex-col gap-1.5">
        {product.variants.map((variant) => (
          <li key={variant.id} className="flex items-center gap-2">
            <span className="min-w-0 flex-1 truncate text-[11px] text-muted" dir="ltr">
              {variant.sku}
            </span>
            <input
              type="number"
              min="0"
              inputMode="numeric"
              value={draft[variant.id] ?? String(variant.stock ?? 0)}
              onChange={(event) =>
                setDraft((current) => ({ ...current, [variant.id]: event.target.value }))
              }
              aria-label={t('bo.prod.stockAria', { sku: variant.sku })}
              className="w-[74px] rounded-sm border border-line bg-surface px-2 py-1 text-center text-[12px] font-bold text-body outline-none focus:border-gold"
            />
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={saving === variant.id}
              onClick={() => save(variant)}
            >
              {saving === variant.id ? t('bo.set.saving') : t('bo.prod.save')}
            </Button>
          </li>
        ))}
      </ul>

      {problem ? <p className="mt-1.5 text-[11px] text-danger">{problem}</p> : null}
      <p className="mt-1.5 text-[10.5px] leading-relaxed text-muted">{t('bo.prod.stockNote')}</p>
    </div>
  );
}

export function ProductsScreen() {
  const t = useCopy();
  const [status, setStatus] = useState('all');
  const [term, setTerm] = useState('');
  const [query, setQuery] = useState('');
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [openId, setOpenId] = useState(null);
  const [attempt, setAttempt] = useState(0);
  /* The page lives beside the rows it brought, and never inside them: a filter
     change starts the list again at one rather than leaving the seller on page
     four of a two-page result. */
  const [page, setPage] = useState(1);
  const [moreBusy, setMoreBusy] = useState(false);

  const filters = {
    ...(status === 'all' ? {} : { status }),
    ...(query ? { q: query } : {}),
  };

  useEffect(() => {
    let alive = true;
    setError(null);
    setPage(1);

    loadSellerProducts({ ...filters, page: 1 })
      .then((next) => {
        if (alive) setData(next);
      })
      .catch((problem) => {
        if (alive) setError(problem);
      });

    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, query, attempt]);

  /* The rest of the list, appended in place: the seller keeps what they were
     reading and the panel keeps its one count line. */
  async function showMore() {
    setMoreBusy(true);
    try {
      const next = await loadSellerProducts({ ...filters, page: page + 1 });
      setData((current) => ({
        items: [...(Array.isArray(current) ? current : (current?.items ?? [])), ...next.items],
        meta: next.meta,
      }));
      setPage(page + 1);
    } catch (problem) {
      setError(problem);
    } finally {
      setMoreBusy(false);
    }
  }

  const products = Array.isArray(data) ? data : (data?.items ?? []);
  /* The list is one page of the shop, so the count says both numbers: a page
     that is all of them reads "13 من 13", and one that is not reads "50 من 80"
     instead of claiming the shop has 50 products. */
  const total = data?.meta && Number.isFinite(data.meta.total) ? data.meta.total : products.length;
  const pages = data?.meta && Number.isFinite(data.meta.pages) ? data.meta.pages : 1;
  const hasMore = page < pages;
  /* Nothing yet and nothing matching are different answers, and the screen
     offers a different way out of each. */
  const filtered = status !== 'all' || Boolean(query);

  const replace = (next) =>
    setData((current) => {
      const list = Array.isArray(current) ? current : (current?.items ?? []);
      const rows = list.map((item) => (item.id === next.id ? next : item));

      return Array.isArray(current) ? rows : { ...current, items: rows };
    });

  const confirm = useConfirm();

  const toggle = async (product) => {
    if (product.status === 'published') {
      const ok = await confirm({
        title: t('bo.prod.unpublishAskTitle', { name: nameOf(product.name) }),
        body: t('bo.prod.unpublishAskBody'),
        object: nameOf(product.name),
        objectLabel: t('bo.prod.object'),
        consequences: [t('bo.prod.unpublishLost1'), t('bo.prod.unpublishLost2')],
        confirmLabel: t('bo.prod.unpublishConfirm'),
      });
      if (!ok) return;
    }
    setBusyId(product.id);
    setError(null);

    try {
      replace(
        product.status === 'published'
          ? await unpublishSellerProduct(product.id)
          : await publishSellerProduct(product.id),
      );
    } catch (problem) {
      setError(problem);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <SellerLayout
      current="products"
      action={
        <div className="flex shrink-0 items-center gap-1.5">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setAttempt((value) => value + 1)}
          >
            {t('bo.prod.refresh')}
          </Button>
          <Button type="button" size="sm" onClick={() => navigate('/seller/products/new')}>
            <Plus className="h-4 w-4" strokeWidth={2.4} aria-hidden="true" />
            {t('bo.prod.new')}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-3">
        {/* One row on a phone too: the filters keep their own width and scroll
            sideways when they must, and the search takes whatever is left. */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="fade-x order-2 flex min-w-0 items-center gap-1 overflow-x-auto pb-0.5 sm:order-1">
            {FILTERS.map((filter) => (
              <button
                key={filter.key}
                type="button"
                onClick={() => setStatus(filter.key)}
                aria-pressed={status === filter.key}
                className={cn(
                  'shrink-0 whitespace-nowrap rounded-pill border px-2.5 py-1 font-head text-[11.5px] font-extrabold transition-colors',
                  status === filter.key
                    ? 'border-transparent bg-ink text-paper'
                    : 'border-line bg-surface text-muted hover:text-body',
                )}
              >
                {t(filter.label)}
              </button>
            ))}
          </div>

          <form
            onSubmit={(event) => {
              event.preventDefault();
              setQuery(term.trim());
            }}
            className="order-1 flex w-full items-center gap-1.5 rounded-pill border border-line bg-surface px-2.5 py-1.5 sm:order-2 sm:ms-auto sm:w-auto sm:min-w-[200px] sm:max-w-[240px] sm:py-1"
          >
            <Search
              className="h-3.5 w-3.5 shrink-0 text-muted"
              strokeWidth={2.2}
              aria-hidden="true"
            />
            <input
              value={term}
              onChange={(event) => setTerm(event.target.value)}
              placeholder={t('bo.prod.searchPlaceholder')}
              aria-label={t('bo.prod.searchAria')}
              className="w-full min-w-0 bg-transparent py-0.5 text-[12.5px] text-body outline-none placeholder:text-muted sm:py-1 sm:text-[11.5px]"
            />
          </form>
        </div>

        {error ? (
          <Panel title={t('bo.prod.loadFailed')}>
            <p className="text-[13px] leading-relaxed text-muted">{t('bo.prod.loadFailedHint')}</p>
          </Panel>
        ) : data === null ? (
          <div className="flex flex-col gap-2">
            {[0, 1, 2].map((key) => (
              <Skeleton key={key} className="h-[68px] w-full rounded-md" />
            ))}
          </div>
        ) : (
          <Panel
            title={
              products.length ? t('bo.count.productsOf', { shown: products.length, total }) : null
            }
          >
            {products.length === 0 ? (
              filtered ? (
                <Empty
                  Icon={PackageSearch}
                  title={t('bo.prod.noMatch')}
                  hint={t('bo.prod.noMatchHint')}
                  action={
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setStatus('all');
                        setQuery('');
                        setTerm('');
                      }}
                    >
                      {t('bo.prod.showAll')}
                    </Button>
                  }
                />
              ) : (
                <Empty
                  Icon={PackageSearch}
                  title={t('bo.prod.empty')}
                  hint={t('bo.prod.emptyHint')}
                  action={
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => navigate('/seller/products/new')}
                    >
                      <Plus className="h-4 w-4" strokeWidth={2.4} aria-hidden="true" />
                      {t('bo.prod.new')}
                    </Button>
                  }
                />
              )
            ) : (
              <ul className="flex flex-col">
                {products.map((product) => {
                  const meta = STATUS[product.status] ?? STATUS.draft;
                  const stock = stockOf(product);
                  const empty = stock === 0;
                  const low = stock <= LOW;

                  return (
                    <li key={product.id} className="border-b border-line last:border-0">
                      <div className="group flex flex-wrap items-center gap-x-3 gap-y-1 py-1 max-[560px]:grid max-[560px]:grid-cols-[auto_auto_1fr_auto] max-[560px]:gap-x-2 max-[560px]:gap-y-1 sm:gap-y-1.5 sm:py-3">
                        <Thumb product={product} />

                        {/* On a phone the name and the price share one line, so
                            the row reads as a block instead of three loose
                            lines with a gap in the middle. From 560 up the
                            price returns to the meta line under the name. */}
                        <div className="min-w-0 flex-1 max-[560px]:col-span-2 max-[560px]:col-start-2 max-[560px]:row-start-1">
                          <div className="max-[560px]:flex max-[560px]:items-baseline max-[560px]:gap-x-2">
                            <button
                              type="button"
                              onClick={() => navigate(`/seller/products/${product.id}`)}
                              className="block max-w-full truncate text-start font-head text-[14px] font-extrabold text-body transition-colors hover:text-gold-deep max-[560px]:min-w-0 max-[560px]:flex-1"
                            >
                              {nameOf(product.name)}
                            </button>
                            <span className="hidden shrink-0 text-[11px] font-bold text-muted max-[560px]:inline">
                              <PriceLine price={product.price} />
                            </span>
                          </div>
                          <p className="mt-0.5 truncate text-[11px] text-muted max-[560px]:hidden">
                            {t('bo.count.options', { count: product.variants.length })}
                            <span className="hidden text-line-strong sm:inline"> · </span>
                            <span className="max-[560px]:hidden">
                              <PriceLine price={product.price} />
                            </span>
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            setOpenId((current) => (current === product.id ? null : product.id))
                          }
                          aria-expanded={openId === product.id}
                          className="shrink-0 text-end max-[560px]:col-start-3 max-[560px]:row-start-2 max-[560px]:justify-self-start max-[560px]:text-start"
                        >
                          <p
                            className={cn(
                              'font-head text-[12px] font-extrabold max-[560px]:rounded-pill max-[560px]:border max-[560px]:border-line max-[560px]:px-2 max-[560px]:py-px max-[560px]:text-[11px] max-[560px]:text-muted',
                              low ? 'text-danger' : 'text-body',
                            )}
                          >
                            {t('bo.prod.inStock', { n: formatCount(stock) })}
                          </p>
                          <p className="mt-0.5 hidden text-[10.5px] text-muted min-[720px]:block">
                            {empty
                              ? t('bo.prod.outOfStock')
                              : low
                                ? t('bo.prod.lowStock')
                                : t('bo.prod.inSale')}
                          </p>
                        </button>

                        <span
                          className={cn(
                            'inline-flex shrink-0 rounded-pill border px-2 py-0.5 font-head text-[10.5px] font-extrabold max-[560px]:col-start-2 max-[560px]:row-start-2 max-[560px]:justify-self-start',
                            meta.tone,
                          )}
                        >
                          {t(meta.label)}
                        </span>
                        <span className="hidden shrink-0 text-[10.5px] text-muted max-[560px]:col-start-4 max-[560px]:row-start-2 max-[560px]:inline max-[560px]:justify-self-end">
                          {t('bo.count.options', { count: product.variants.length })}
                        </span>

                        {product.status === 'hidden' ? (
                          <span className="shrink-0 text-[10.5px] text-muted">
                            {t('bo.prod.removedByAdmin')}
                          </span>
                        ) : (
                          /* Icons, not a filled button per row: fourteen of them
                             down the edge shouted louder than the products they
                             act on. Quiet until the row is hovered on a wide
                             screen, and always there on a phone, which has no
                             hover to reveal them. */
                          <div className="row-actions flex shrink-0 items-center gap-0.5 max-[560px]:col-start-4 max-[560px]:row-start-1">
                            <button
                              type="button"
                              onClick={() => navigate(`/seller/products/${product.id}`)}
                              title={t('bo.prod.edit')}
                              aria-label={t('bo.prod.edit')}
                              className="grid h-8 w-8 place-items-center rounded-sm max-[560px]:h-7 max-[560px]:w-7 text-muted transition-colors hover:bg-surface2 hover:text-body"
                            >
                              <Pencil className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => toggle(product)}
                              disabled={busyId === product.id}
                              title={
                                product.status === 'published'
                                  ? t('bo.prod.unpublish')
                                  : t('bo.prod.publish')
                              }
                              aria-label={
                                product.status === 'published'
                                  ? t('bo.prod.unpublish')
                                  : t('bo.prod.publish')
                              }
                              className="grid h-8 w-8 place-items-center rounded-sm max-[560px]:h-7 max-[560px]:w-7 text-muted transition-colors hover:bg-surface2 hover:text-body disabled:opacity-50"
                            >
                              {product.status === 'published' ? (
                                <EyeOff className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                              ) : (
                                <Eye className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                              )}
                            </button>
                          </div>
                        )}
                      </div>

                      {openId === product.id ? (
                        <StockEditor product={product} onSaved={replace} />
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            )}

            {/* The rest of the shop is one press away, in the same words the
                storefront uses, and only while there is more to fetch. */}
            {hasMore ? (
              <div className="mt-3 flex justify-center">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={showMore}
                  disabled={moreBusy}
                >
                  {moreBusy ? t('bo.more.loading') : t('bo.more')}
                </Button>
              </div>
            ) : null}
          </Panel>
        )}
      </div>
    </SellerLayout>
  );
}
