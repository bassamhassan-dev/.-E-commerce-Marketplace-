import { Boxes, PackageSearch, Search } from 'lucide-react';
import { useEffect, useState } from 'react';

import {
  loadSellerProducts,
  publishSellerProduct,
  unpublishSellerProduct,
} from '../../../api/seller';
import { formatCount, formatMoney, nameOf, toArabicDigits } from '../../../lib/format';
import { cn } from '../../../lib/utils';
import { Button } from '../../ui/button';
import { Skeleton } from '../../ui/skeleton';
import { Empty, Panel } from '../../backoffice/Panel';
import { SellerLayout } from '../SellerLayout';

/** The three states a listing can be in, and who can move it. */
const STATUS = {
  published: { label: 'منشور', tone: 'border-link/30 bg-link-tint text-link-deep' },
  draft: { label: 'مسودة', tone: 'border-line bg-surface2 text-muted' },
  hidden: { label: 'متشال', tone: 'border-danger/35 bg-danger-tint text-danger' },
};

const FILTERS = [
  { key: 'all', label: 'الكل' },
  { key: 'published', label: 'منشور' },
  { key: 'draft', label: 'مسودة' },
  { key: 'hidden', label: 'متشال' },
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
          src={image.url}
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

export function ProductsScreen() {
  const [status, setStatus] = useState('all');
  const [term, setTerm] = useState('');
  const [query, setQuery] = useState('');
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [busyId, setBusyId] = useState(null);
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

  const toggle = async (product) => {
    setBusyId(product.id);
    setError(null);

    try {
      const next =
        product.status === 'published'
          ? await unpublishSellerProduct(product.id)
          : await publishSellerProduct(product.id);

      setData((current) => {
        const list = Array.isArray(current) ? current : (current?.items ?? []);
        return list.map((item) => (item.id === next.id ? next : item));
      });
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
        <Button type="button" variant="outline" onClick={() => setAttempt((value) => value + 1)}>
          تحديث
        </Button>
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
                ? `${formatCount(products.length)} منتج${status === 'all' && !query ? '' : ' في النتيجة دي'}`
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
                  const low = stock <= LOW;

                  return (
                    <li
                      key={product.id}
                      className="flex items-center gap-3 border-b border-line py-3 last:border-0"
                    >
                      <Thumb product={product} />

                      <div className="min-w-0 flex-1">
                        <p className="truncate font-head text-[13px] font-extrabold text-body">
                          {nameOf(product.name)}
                        </p>
                        <p className="mt-0.5 truncate text-[11px] text-muted">
                          {formatCount(product.variants.length)} خيار
                          <span className="text-line-strong"> · </span>
                          <PriceLine price={product.price} />
                        </p>
                      </div>

                      <div className="hidden shrink-0 text-end min-[720px]:block">
                        <p
                          className={cn(
                            'font-head text-[12px] font-extrabold',
                            low ? 'text-danger' : 'text-body',
                          )}
                        >
                          {toArabicDigits(stock)} في المخزن
                        </p>
                        <p className="mt-0.5 text-[10.5px] text-muted">
                          {low ? 'قرب يخلص' : 'متاح للبيع'}
                        </p>
                      </div>

                      <span
                        className={cn(
                          'shrink-0 rounded-pill border px-2 py-0.5 font-head text-[10.5px] font-extrabold',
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
