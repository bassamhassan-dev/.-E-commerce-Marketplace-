import { Boxes, PackageSearch, Plus, Search } from 'lucide-react';
import { useEffect, useState } from 'react';

import {
  loadSellerProducts,
  publishSellerProduct,
  setSellerStock,
  unpublishSellerProduct,
} from '../../../api/seller';
import { arabicCount, formatMoney, nameOf, toArabicDigits } from '../../../lib/format';
import { cn } from '../../../lib/utils';
import { navigate } from '../../../lib/router';
import { Button } from '../../ui/button';
import { Skeleton } from '../../ui/skeleton';
import { Empty, Panel } from '../../backoffice/Panel';
import { SellerLayout } from '../SellerLayout';
import { imageUrl } from '../../../lib/image';

/** The three states a listing can be in, in the words the admin catalogue uses. */
const STATUS = {
  published: { label: 'منشور', tone: 'border-link/30 bg-link-tint text-link-deep' },
  draft: { label: 'مسودة', tone: 'border-line bg-surface2 text-muted' },
  hidden: { label: 'مخفي', tone: 'border-danger/35 bg-danger-tint text-danger' },
};

const FILTERS = [
  { key: 'all', label: 'الكل' },
  { key: 'published', label: 'منشور' },
  { key: 'draft', label: 'مسودة' },
  { key: 'hidden', label: 'مخفي' },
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
    <span className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-sm border border-line bg-surface2">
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
      setProblem(error.message || 'المخزون مش راضي يتحدّث دلوقتي.');
    } finally {
      setSaving(null);
    }
  };

  return (
    <div className="mb-3 rounded-md border border-line bg-surface2 p-2.5">
      <p className="font-head text-[11.5px] font-extrabold text-body">المخزون</p>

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
              aria-label={`مخزون ${variant.sku}`}
              className="w-[74px] rounded-sm border border-line bg-surface px-2 py-1 text-center text-[12px] font-bold text-body outline-none focus:border-gold"
            />
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={saving === variant.id}
              onClick={() => save(variant)}
            >
              {saving === variant.id ? 'بنحفظ…' : 'حفظ'}
            </Button>
          </li>
        ))}
      </ul>

      {problem ? <p className="mt-1.5 text-[11px] text-danger">{problem}</p> : null}
      <p className="mt-1.5 text-[10.5px] leading-relaxed text-muted">
        الرقم ده هو اللي هيتاح للعميل، وكل تعديل بيتسجل في حركة المخزون.
      </p>
    </div>
  );
}

export function ProductsScreen() {
  const [status, setStatus] = useState('all');
  const [term, setTerm] = useState('');
  const [query, setQuery] = useState('');
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [openId, setOpenId] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    setError(null);

    loadSellerProducts({
      ...(status === 'all' ? {} : { status }),
      ...(query ? { q: query } : {}),
    })
      .then((next) => {
        if (alive) setData(next);
      })
      .catch((problem) => {
        if (alive) setError(problem);
      });

    return () => {
      alive = false;
    };
  }, [status, query, attempt]);

  const products = Array.isArray(data) ? data : (data?.items ?? []);

  const replace = (next) =>
    setData((current) => {
      const list = Array.isArray(current) ? current : (current?.items ?? []);
      return list.map((item) => (item.id === next.id ? next : item));
    });

  const toggle = async (product) => {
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
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" onClick={() => setAttempt((value) => value + 1)}>
            تحديث
          </Button>
          <Button type="button" onClick={() => navigate('/seller/products/new')}>
            <Plus className="h-4 w-4" strokeWidth={2.4} aria-hidden="true" />
            منتج جديد
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {FILTERS.map((filter) => (
            <button
              key={filter.key}
              type="button"
              onClick={() => setStatus(filter.key)}
              aria-pressed={status === filter.key}
              className={cn(
                'rounded-pill border px-3 py-1.5 font-head text-[12px] font-extrabold transition-colors',
                status === filter.key
                  ? 'border-transparent bg-gold text-ink shadow-gold'
                  : 'border-line bg-surface text-muted hover:text-body',
              )}
            >
              {filter.label}
            </button>
          ))}

          <form
            onSubmit={(event) => {
              event.preventDefault();
              setQuery(term.trim());
            }}
            className="ms-auto flex items-center gap-1.5 rounded-pill border border-line bg-surface px-2 py-1"
          >
            <Search className="h-3.5 w-3.5 text-muted" strokeWidth={2.2} aria-hidden="true" />
            <input
              value={term}
              onChange={(event) => setTerm(event.target.value)}
              placeholder="اسم المنتج أو الكود"
              aria-label="بحث في المنتجات"
              className="w-[150px] bg-transparent py-1 text-[12px] text-body outline-none placeholder:text-muted"
            />
          </form>
        </div>

        {error ? (
          <Panel title="المنتجات مش راضية تيجي">
            <p className="text-[13px] leading-relaxed text-muted">
              جرّب تحديث الصفحة. لو المشكلة فضلت، الإدارة تقدر تشوفها من عندها.
            </p>
          </Panel>
        ) : data === null ? (
          <div className="flex flex-col gap-2">
            {[0, 1, 2].map((key) => (
              <Skeleton key={key} className="h-[68px] w-full rounded-md" />
            ))}
          </div>
        ) : (
          <Panel
            title="منتجات متجرك"
            hint={
              products.length
                ? `${arabicCount(products.length, {
                    one: 'منتج واحد',
                    two: 'منتجين',
                    few: 'منتجات',
                    many: 'منتج',
                  })}${status === 'all' && !query ? '' : ' في النتيجة دي'}`
                : null
            }
          >
            {products.length === 0 ? (
              <Empty
                Icon={PackageSearch}
                title="مفيش منتجات هنا"
                hint="لو الفلتر أو البحث ضيّق، جرّب الكل. المنتجات اللي تنشرها تظهر هنا."
              />
            ) : (
              <ul className="flex flex-col">
                {products.map((product) => {
                  const meta = STATUS[product.status] ?? STATUS.draft;
                  const stock = stockOf(product);
                  const empty = stock === 0;
                  const low = stock <= LOW;

                  return (
                    <li key={product.id} className="border-b border-line last:border-0">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 py-3">
                        <Thumb product={product} />

                        <div className="min-w-0 flex-1">
                          <button
                            type="button"
                            onClick={() => navigate(`/seller/products/${product.id}`)}
                            className="block max-w-full truncate text-start font-head text-[13px] font-extrabold text-body transition-colors hover:text-gold-deep"
                          >
                            {nameOf(product.name)}
                          </button>
                          <p className="mt-0.5 truncate text-[11px] text-muted">
                            {arabicCount(product.variants.length, {
                              one: 'خيار واحد',
                              two: 'خيارين',
                              few: 'خيارات',
                              many: 'خيار',
                            })}
                            <span className="text-line-strong"> · </span>
                            <PriceLine price={product.price} />
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            setOpenId((current) => (current === product.id ? null : product.id))
                          }
                          aria-expanded={openId === product.id}
                          className="shrink-0 text-end max-[560px]:order-last max-[560px]:basis-full max-[560px]:text-start"
                        >
                          <p
                            className={cn(
                              'font-head text-[12px] font-extrabold',
                              low ? 'text-danger' : 'text-body',
                            )}
                          >
                            {toArabicDigits(stock)} في المخزن
                          </p>
                          <p className="mt-0.5 hidden text-[10.5px] text-muted min-[720px]:block">
                            {empty
                              ? 'خلص من المخزن · عدّل المخزون'
                              : low
                                ? 'قرب يخلص · عدّل المخزون'
                                : 'متاح للبيع · عدّل المخزون'}
                          </p>
                        </button>

                        <span
                          className={cn(
                            'hidden shrink-0 rounded-pill border px-2 py-0.5 font-head text-[10.5px] font-extrabold min-[560px]:inline-flex',
                            meta.tone,
                          )}
                        >
                          {meta.label}
                        </span>

                        {product.status === 'hidden' ? (
                          <span className="shrink-0 text-[10.5px] text-muted">الإدارة شالته</span>
                        ) : (
                          <Button
                            type="button"
                            size="sm"
                            variant={product.status === 'published' ? 'quiet' : 'gold'}
                            disabled={busyId === product.id}
                            onClick={() => toggle(product)}
                          >
                            {product.status === 'published' ? 'إلغاء النشر' : 'نشر'}
                          </Button>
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
          </Panel>
        )}
      </div>
    </SellerLayout>
  );
}
