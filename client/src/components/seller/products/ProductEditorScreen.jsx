import { ArrowRight } from 'lucide-react';
import { useEffect, useState } from 'react';

import { createSellerProduct, loadCategories, loadSellerProduct } from '../../../api/seller';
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

const toPiastres = (value) => Math.round(Number(value) * 100);

/** A new product starts as a draft with its name, its category and, if they have it, one variant. */
function NewProduct({ categories }) {
  const [name, setName] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [sku, setSku] = useState('');
  const [price, setPrice] = useState('');
  const [stock, setStock] = useState('0');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState(null);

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
      title="منتج جديد"
      subtitle="الاسم والفئة الأول، وبعدها الصور والخيارات والنشر."
    >
      <div className="mx-auto flex w-full max-w-[720px] flex-col gap-3">
        <button
          type="button"
          onClick={() => navigate('/seller/products')}
          className="inline-flex w-fit items-center gap-1.5 rounded-sm px-1 py-1 font-head text-[12px] font-extrabold text-muted transition-colors hover:text-body"
        >
          <ArrowRight className="h-3.5 w-3.5" strokeWidth={2.2} aria-hidden="true" />
          كل المنتجات
        </button>

        <Panel title="بيانات المنتج" hint="تقدر تعدّل أي حاجة منها بعدين من صفحة المنتج.">
          <form onSubmit={submit} className="flex flex-col gap-3">
            <div className="grid gap-3 min-[720px]:grid-cols-2">
              <Field
                id="new-name-ar"
                label="الاسم بالعربي"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="سماعة بلوتوث"
                required
                minLength={2}
                maxLength={120}
              />
              <Field
                id="new-name-en"
                label="الاسم بالإنجليزي (اختياري)"
                value={nameEn}
                onChange={(event) => setNameEn(event.target.value)}
                placeholder="Bluetooth headphones"
                maxLength={120}
              />
            </div>

            <Area
              id="new-description"
              label="الوصف بالعربي"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="اكتب اللي العميل محتاج يعرفه: الخامة، المقاسات، الضمان..."
              required
              minLength={2}
              maxLength={5000}
            />

            <Picker
              id="new-category"
              label="الفئة"
              value={categoryId}
              onChange={(event) => setCategoryId(event.target.value)}
              required
            >
              <option value="">اختار الفئة</option>
              {categoryOptions(categories).map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </Picker>

            <div className="grid gap-3 min-[720px]:grid-cols-3">
              <Field
                id="new-sku"
                label="كود أول خيار (اختياري)"
                value={sku}
                onChange={(event) => setSku(event.target.value)}
                placeholder="SKU-1"
                dir="ltr"
                maxLength={40}
              />
              <Field
                id="new-price"
                label="السعر بالجنيه"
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
                label="المخزون"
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
              لو سبت الكود فاضي، المنتج هيتعمل كمسودة، وتقدر تزوّد الخيارات من صفحته.
            </p>

            <Problem error={problem} />

            <div className="flex items-center gap-2">
              <Button type="submit" size="sm" disabled={busy}>
                {busy ? 'بنعمل المنتج…' : 'اعمل المنتج'}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => navigate('/seller/products')}
                disabled={busy}
              >
                إلغاء
              </Button>
            </div>
          </form>
        </Panel>
      </div>
    </SellerLayout>
  );
}

export function ProductEditorScreen({ productId }) {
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
      title={product ? product.name.ar : 'المنتج'}
      subtitle="بيانات المنتج وصوره وخياراته، والنشر من هنا."
      action={
        product ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => navigate('/seller/products')}
          >
            كل المنتجات
          </Button>
        ) : null
      }
    >
      {error ? (
        <Panel title="مش عارفين نجيب المنتج دلوقتي">
          <p className="text-[13px] text-muted">جرّب ترجع للمنتجات وتفتحه تاني.</p>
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
