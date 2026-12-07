import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, MapPin } from 'lucide-react';

import {
  createAddress,
  loadAddresses,
  loadGovernorates,
  placeOrder,
  quoteCart,
  quoteCoupon,
} from '../../api/orders';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useToast } from '../../context/ToastContext';
import { moneyFromMinor, toArabicDigits } from '../../lib/format';
import { deliveryText } from '../../lib/orderStatus';
import { navigate } from '../../lib/router';
import { cn } from '../../lib/utils';
import { Button } from '../ui/button';

const PHONE = /^(?:\+20|0020|0)?1[0125]\d{8}$/;

/** Each refusal the coupon can answer with, said the way a buyer reads it. */
const COUPON_MESSAGES = {
  COUPON_INVALID: 'الكود ده مش موجود',
  COUPON_INACTIVE: 'الكود ده متوقف دلوقتي',
  COUPON_NOT_STARTED: 'الكود ده لسه ما بدأش',
  COUPON_EXPIRED: 'الكود ده انتهت صلاحيته',
  COUPON_MIN_ORDER: 'الطلب أقل من الحد الأدنى للكود ده',
  COUPON_USED_UP: 'الكود ده خلص عدد استخداماته',
  COUPON_USER_LIMIT: 'إنت استخدمت الكود ده قبل كده',
};

const EMPTY_FORM = {
  recipientName: '',
  phone: '',
  governorate: '',
  city: '',
  street: '',
  building: '',
  floor: '',
  apartment: '',
  notes: '',
};

/** A key per checkout attempt: a retry after a dropped connection is the same order. */
function newKey() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();

  return 'order-' + Date.now() + '-' + Math.random().toString(36).slice(2);
}

function digits(value) {
  return String(value || '').replace(/[\s-]/g, '');
}

const MESSAGES = {
  CART_EMPTY: 'العربة فاضية. ارجع ضيف حاجة وابدأ من جديد.',
  OUT_OF_STOCK: 'حاجة في عربتك خلصت من المخزن قبل ما تأكد. راجع العربة.',
  PRODUCT_UNAVAILABLE: 'حاجة في عربتك بقت مش متاحة. راجع العربة.',
  SHIPPING_NOT_AVAILABLE: 'في متجر في عربتك مش بيشحن للمحافظة دي. جرّب محافظة تانية أو شيل منتجاته.',
  VALIDATION_ERROR: 'في حقل محتاج تصحيح. شوف البيانات وجرّب تاني.',
  NETWORK: 'مش قادرين نوصل بالسيرفر. جرّب تاني.',
  TIMEOUT: 'السيرفر اتأخر في الرد. جرّب تاني.',
  ADDRESS_LIMIT_REACHED: 'وصلت لحد العناوين المسموح بيه. اختار عنوان محفوظ بدل ما تضيف واحد.',
};

function messageFor(error) {
  if (error && MESSAGES[error.code]) {
    const detail = error.details && error.details[0];
    return detail && error.code === 'VALIDATION_ERROR' ? detail.message : MESSAGES[error.code];
  }

  return (error && error.message) || 'حصلت مشكلة. جرّب تاني.';
}

function Field({ id, label, value, onChange, placeholder, hint, invalid, inputMode }) {
  return (
    <div>
      <label
        htmlFor={id}
        className="mb-1.5 block font-head text-[12.5px] font-extrabold text-muted"
      >
        {label}
      </label>
      <input
        id={id}
        name={id}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        inputMode={inputMode}
        aria-invalid={invalid || undefined}
        className={cn(
          'h-[44px] w-full rounded-sm border bg-surface2 px-3.5 text-[14px] text-body outline-none transition-colors duration-200 placeholder:text-placeholder',
          'focus:border-gold focus:ring-2 focus:ring-gold/25',
          invalid ? 'border-danger' : 'border-line hover:border-line-strong',
        )}
      />
      {hint ? <p className="mt-1 text-[11px] text-muted">{hint}</p> : null}
    </div>
  );
}

/**
 * The checkout.
 *
 * The address comes first because the governorate is what prices the shipping.
 * The quote then shows, per store, the fee and the wait the store promised,
 * and only after that can the order be placed: the buyer confirms a total they
 * have actually seen, not one the page will discover afterwards.
 */
export function CheckoutPage() {
  const { status } = useAuth();
  const cart = useCart();
  const { show } = useToast();

  const [addresses, setAddresses] = useState(null);
  const [governorates, setGovernorates] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [addingNew, setAddingNew] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [contactPhone, setContactPhone] = useState('');
  const [phoneTouched, setPhoneTouched] = useState(false);
  const [note, setNote] = useState('');
  const [saveAddress, setSaveAddress] = useState(true);
  const [quote, setQuote] = useState(null);
  const [quoteError, setQuoteError] = useState(null);
  const [quoting, setQuoting] = useState(false);
  const [placing, setPlacing] = useState(false);
  const [failure, setFailure] = useState(null);
  const [coupon, setCoupon] = useState(null);
  const [couponInput, setCouponInput] = useState('');
  const [couponError, setCouponError] = useState(null);
  const [couponBusy, setCouponBusy] = useState(false);
  const idempotencyKey = useRef(newKey());

  useEffect(() => {
    if (status === 'anonymous') navigate('/signin?next=%2Fcheckout', { replace: true });
  }, [status]);

  useEffect(() => {
    let alive = true;

    loadGovernorates()
      .then((rows) => {
        if (alive) setGovernorates(rows);
      })
      .catch(() => {
        /* the picker falls back to what the saved addresses carry */
      });

    loadAddresses()
      .then((rows) => {
        if (!alive) return;
        setAddresses(rows);
        const preferred = rows.find((row) => row.isDefault) || rows[0] || null;
        if (preferred) {
          setSelectedId(preferred.id);
          setContactPhone((current) => current || preferred.phone);
        } else {
          setAddingNew(true);
        }
      })
      .catch(() => {
        if (alive) setAddresses([]);
      });

    return () => {
      alive = false;
    };
  }, []);

  const selected = useMemo(
    () => (addresses ?? []).find((row) => row.id === selectedId) ?? null,
    [addresses, selectedId],
  );

  const governorate = addingNew || !selected ? form.governorate : selected.governorate;

  const governorateName = useCallback(
    (slug) => {
      const found = governorates.find((row) => row.code === slug);
      if (found) return found.name.ar || found.name.en;
      const saved = (addresses ?? []).find((row) => row.governorate === slug);
      return saved ? saved.governorate : slug;
    },
    [governorates, addresses],
  );

  const itemCount = cart.summary.itemCount;

  /* The quote is the price the order will charge, so it is re-read whenever the
     governorate or the cart changes, never cached across a change. */
  useEffect(() => {
    if (!governorate || itemCount === 0) {
      setQuote(null);
      setQuoteError(null);
      return undefined;
    }

    let alive = true;
    setQuoting(true);
    setQuoteError(null);

    const timer = setTimeout(() => {
      quoteCart(governorate)
        .then((next) => {
          if (alive) setQuote(next);
        })
        .catch((error) => {
          if (!alive) return;
          setQuote(null);
          setQuoteError(messageFor(error));
        })
        .finally(() => {
          if (alive) setQuoting(false);
        });
    }, 150);

    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [governorate, itemCount]);

  const pickAddress = (address) => {
    setSelectedId(address.id);
    setAddingNew(false);
    if (!phoneTouched) setContactPhone(address.phone);
  };

  const editForm = (field) => (event) => {
    const value = event.target.value;
    setForm((current) => ({ ...current, [field]: value }));
    if (field === 'phone' && !phoneTouched) setContactPhone(value);
  };

  const addressReady =
    !addingNew && selected
      ? true
      : form.recipientName.trim().length > 1 &&
        PHONE.test(digits(form.phone)) &&
        Boolean(form.governorate) &&
        form.city.trim().length > 1 &&
        form.street.trim().length > 2;

  const phoneReady = PHONE.test(digits(contactPhone));
  const nothingToFix = quote ? quote.unavailable.length === 0 : false;
  const canConfirm =
    !placing && !quoting && Boolean(quote) && nothingToFix && addressReady && phoneReady;

  /* The quote never spends the code: the order is what uses it, once. */
  const applyCoupon = async () => {
    const code = couponInput.trim();
    if (!code) return;

    setCouponBusy(true);
    setCouponError(null);
    try {
      setCoupon(await quoteCoupon(code));
    } catch (problem) {
      setCoupon(null);
      setCouponError(COUPON_MESSAGES[problem?.code] ?? 'الكود ده مش شغال على الطلب ده');
    } finally {
      setCouponBusy(false);
    }
  };

  const confirm = async () => {
    setFailure(null);
    setPlacing(true);

    try {
      let addressId = null;
      let address = null;

      if (addingNew || !selected) {
        if (saveAddress) {
          try {
            const saved = await createAddress(form);
            addressId = saved.id;
          } catch {
            // The order is the point; a saved address is a convenience. If the
            // save fails, the checkout still sends the address it was given.
            address = { ...form };
          }
        } else {
          address = { ...form };
        }
      } else {
        addressId = selected.id;
      }

      const order = await placeOrder({
        addressId,
        address,
        contactPhone: digits(contactPhone),
        note: note.trim() || undefined,
        couponCode: coupon?.code,
        idempotencyKey: idempotencyKey.current,
      });

      cart.reset();
      show('طلبك اتسجل. هتشوف حالته في طلباتي.');
      navigate('/orders/' + order.id);
    } catch (error) {
      setFailure(messageFor(error));
      if (error.code === 'CART_EMPTY') cart.refresh();
    } finally {
      setPlacing(false);
    }
  };

  if (status === 'loading') {
    return (
      <main className="mx-auto w-full max-w-[1080px] px-5 py-16 max-[560px]:px-3.5">
        <p className="text-[14px] text-muted">بنجهّز صفحة الدفع…</p>
      </main>
    );
  }

  if (cart.items.length === 0) {
    return (
      <main className="mx-auto w-full max-w-[720px] px-5 py-16 text-center max-[560px]:px-3.5">
        <h1 className="text-[22px] font-extrabold">مفيش حاجة تتشترى</h1>
        <p className="mt-2 text-[14px] text-muted">
          العربة فاضية، أو الطلب اللي لسه اتسجل شال اللي كان فيها.
        </p>
        <Button className="mt-6" onClick={() => navigate('/')}>
          ارجع للسوق
        </Button>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-[1080px] px-5 py-10 max-[560px]:px-3.5">
      <h1 className="text-[26px] font-extrabold">إتمام الشراء</h1>
      <p className="mt-1.5 text-[14px] text-muted">
        العنوان الأول، وبعده السعر النهائي بالشحن لكل متجر، قبل ما تأكد الطلب.
      </p>

      <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex flex-col gap-4">
          <section className="rounded-lg border border-line bg-surface p-4 shadow-2">
            <h2 className="font-head text-[15px] font-extrabold">عنوان التسليم</h2>

            {addresses === null ? (
              <p className="mt-3 text-[13px] text-muted">بنجيب عناوينك…</p>
            ) : (
              <ul className="mt-3 flex flex-col gap-2">
                {addresses.map((address) => (
                  <li key={address.id}>
                    <button
                      type="button"
                      onClick={() => pickAddress(address)}
                      className={cn(
                        'w-full rounded-sm border p-3 text-start transition-colors duration-200',
                        !addingNew && selectedId === address.id
                          ? 'border-gold bg-gold-tint'
                          : 'border-line hover:border-line-strong',
                      )}
                    >
                      <span className="flex items-center justify-between gap-2">
                        <span className="text-[13.5px] font-extrabold">
                          {address.recipientName}
                        </span>
                        {address.isDefault ? (
                          <span className="text-[11px] text-muted">افتراضي</span>
                        ) : null}
                      </span>
                      <span className="mt-1 block text-[12.5px] text-muted">
                        {address.street}
                        {address.building ? '، عمارة ' + address.building : ''}، {address.city}،{' '}
                        {governorateName(address.governorate)}
                      </span>
                      <span className="mt-0.5 block text-[12.5px] text-muted">{address.phone}</span>
                    </button>
                  </li>
                ))}

                <li>
                  <button
                    type="button"
                    onClick={() => {
                      setAddingNew(true);
                      setSelectedId(null);
                      setForm((current) => ({
                        ...current,
                        recipientName: current.recipientName || '',
                        phone: current.phone || contactPhone,
                      }));
                    }}
                    className={cn(
                      'flex w-full items-center gap-2 rounded-sm border p-3 text-start text-[13px] font-extrabold transition-colors duration-200',
                      addingNew
                        ? 'border-gold bg-gold-tint'
                        : 'border-dashed border-line-strong hover:border-gold',
                    )}
                  >
                    <MapPin
                      className="h-4 w-4 text-gold-deep"
                      strokeWidth={1.8}
                      aria-hidden="true"
                    />
                    عنوان جديد
                  </button>
                </li>
              </ul>
            )}

            {addingNew ? (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <Field
                  id="recipientName"
                  label="اسم المستلم"
                  value={form.recipientName}
                  onChange={editForm('recipientName')}
                  placeholder="مين يستلم الطلب"
                />
                <Field
                  id="addressPhone"
                  label="موبايل العنوان"
                  value={form.phone}
                  onChange={editForm('phone')}
                  placeholder="01xxxxxxxxx"
                  inputMode="tel"
                  invalid={Boolean(form.phone) && !PHONE.test(digits(form.phone))}
                  hint="010 أو 011 أو 012 أو 015 و٨ أرقام."
                />
                <div>
                  <label
                    htmlFor="governorate"
                    className="mb-1.5 block font-head text-[12.5px] font-extrabold text-muted"
                  >
                    المحافظة
                  </label>
                  <select
                    id="governorate"
                    value={form.governorate}
                    onChange={editForm('governorate')}
                    className="h-[44px] w-full rounded-sm border border-line bg-surface2 px-3 text-[14px] text-body outline-none transition-colors duration-200 hover:border-line-strong focus:border-gold focus:ring-2 focus:ring-gold/25"
                  >
                    <option value="">اختار المحافظة</option>
                    {governorates.map((row) => (
                      <option key={row.code} value={row.code}>
                        {row.name.ar || row.name.en}
                      </option>
                    ))}
                  </select>
                </div>
                <Field
                  id="city"
                  label="المدينة أو المركز"
                  value={form.city}
                  onChange={editForm('city')}
                  placeholder="مثال: سموحة"
                />
                <div className="sm:col-span-2">
                  <Field
                    id="street"
                    label="الشارع"
                    value={form.street}
                    onChange={editForm('street')}
                    placeholder="اسم الشارع ورقم العمارة لو حابب"
                  />
                </div>
                <Field
                  id="building"
                  label="العمارة (اختياري)"
                  value={form.building}
                  onChange={editForm('building')}
                />
                <Field
                  id="floor"
                  label="الدور (اختياري)"
                  value={form.floor}
                  onChange={editForm('floor')}
                />
                <Field
                  id="apartment"
                  label="الشقة (اختياري)"
                  value={form.apartment}
                  onChange={editForm('apartment')}
                />
                <Field
                  id="addressNotes"
                  label="ملاحظات للعنوان (اختياري)"
                  value={form.notes}
                  onChange={editForm('notes')}
                />
                <label className="flex items-center gap-2 text-[12.5px] text-muted sm:col-span-2">
                  <input
                    type="checkbox"
                    checked={saveAddress}
                    onChange={(event) => setSaveAddress(event.target.checked)}
                    className="h-4 w-4 accent-[var(--color-gold)]"
                  />
                  احفظ العنوان ده للمرات الجاية
                </label>
              </div>
            ) : null}
          </section>

          <section className="rounded-lg border border-line bg-surface p-4 shadow-2">
            <h2 className="font-head text-[15px] font-extrabold">بيانات التواصل</h2>
            <p className="mt-1 text-[12px] text-muted">
              الرقم ده اللي شركة الشحن بتكلم عليه. ممكن يختلف عن رقم العنوان.
            </p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <Field
                id="contactPhone"
                label="موبايل التواصل"
                value={contactPhone}
                onChange={(event) => {
                  setPhoneTouched(true);
                  setContactPhone(event.target.value);
                }}
                placeholder="01xxxxxxxxx"
                inputMode="tel"
                invalid={Boolean(contactPhone) && !phoneReady}
                hint={phoneReady ? undefined : 'محتاجين موبايل مصري صحيح.'}
              />
              <Field
                id="note"
                label="ملاحظة على الطلب (اختياري)"
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder="أي حاجة تفيد المندوب"
              />
            </div>
          </section>
        </div>

        <aside className="h-fit rounded-lg border border-line bg-surface p-4 shadow-2 lg:sticky lg:top-[120px]">
          <h2 className="font-head text-[15px] font-extrabold">السعر قبل التأكيد</h2>

          {!governorate ? (
            <p className="mt-3 text-[13px] text-muted">اختار عنوان أو محافظة عشان نحسب الشحن.</p>
          ) : quoting ? (
            <p className="mt-3 text-[13px] text-muted">بنحسب الشحن لكل متجر…</p>
          ) : quoteError ? (
            <p className="mt-3 rounded-sm bg-danger-tint px-3 py-2 text-[12.5px] font-bold text-danger">
              {quoteError}
            </p>
          ) : quote ? (
            <div className="mt-3 flex flex-col gap-3">
              {quote.stores.map((group) => (
                <div key={group.store.id} className="rounded-sm border border-line p-3">
                  <p className="text-[13px] font-extrabold">
                    {group.store.name ? group.store.name.ar || group.store.name.en : 'متجر'}
                  </p>
                  <ul className="mt-1.5 flex flex-col gap-1">
                    {group.items.map((line) => (
                      <li
                        key={line.productId + line.variantId}
                        className="flex items-start justify-between gap-2 text-[12.5px] text-muted"
                      >
                        <span className="min-w-0 truncate">
                          {line.name ? line.name.ar || line.name.en : 'منتج'} ×{' '}
                          {toArabicDigits(line.quantity)}
                        </span>
                        <span className="shrink-0">{moneyFromMinor(line.lineTotal)}</span>
                      </li>
                    ))}
                  </ul>
                  <dl className="mt-2 flex flex-col gap-1 border-t border-line pt-2 text-[12.5px]">
                    <div className="flex items-center justify-between">
                      <dt className="text-muted">الشحن</dt>
                      <dd>{moneyFromMinor(group.shippingFee)}</dd>
                    </div>
                    <div className="flex items-center justify-between">
                      <dt className="text-muted">المدة</dt>
                      <dd>{deliveryText(group.deliveryDays)}</dd>
                    </div>
                  </dl>
                </div>
              ))}

              {quote.unavailable.length ? (
                <div className="rounded-sm bg-danger-tint px-3 py-2 text-[12px] font-bold text-danger">
                  <p>السطور دي مش قابلة للشراء دلوقتي:</p>
                  <ul className="mt-1 list-disc ps-4">
                    {quote.unavailable.map((row) => (
                      <li key={row.productId + row.variantId}>{row.message}</li>
                    ))}
                  </ul>
                </div>
              ) : null}

              <div className="border-t border-line pt-2">
                <p className="mb-1.5 font-head text-[12.5px] font-extrabold text-muted">كود الخصم</p>
                {coupon ? (
                  <div className="flex items-center justify-between gap-2 rounded-sm bg-link-tint px-3 py-2">
                    <span
                      className="font-head text-[12.5px] font-extrabold text-link-deep"
                      dir="ltr"
                    >
                      {coupon.code}
                    </span>
                    <button
                      type="button"
                      className="text-[11.5px] font-bold text-muted underline"
                      onClick={() => {
                        setCoupon(null);
                        setCouponInput('');
                        setCouponError(null);
                      }}
                    >
                      شيل الكود
                    </button>
                  </div>
                ) : (
                  <div className="flex items-start gap-2">
                    <input
                      id="coupon"
                      name="coupon"
                      aria-label="كود الخصم"
                      dir="ltr"
                      value={couponInput}
                      onChange={(event) => setCouponInput(event.target.value)}
                      placeholder="SAVE10"
                      className="h-[40px] w-full flex-1 rounded-sm border border-line bg-surface2 px-3 text-[13px] uppercase text-body outline-none focus:border-gold focus:ring-2 focus:ring-gold/25"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={couponBusy || !couponInput.trim()}
                      onClick={applyCoupon}
                      aria-busy={couponBusy || undefined}
                    >
                      {couponBusy ? 'بنراجع…' : 'تطبيق'}
                    </Button>
                  </div>
                )}
                {couponError ? (
                  <p className="mt-1.5 text-[11.5px] font-bold text-danger">{couponError}</p>
                ) : null}
              </div>

              <dl className="flex flex-col gap-1.5 border-t border-line pt-2 text-[13px]">
                <div className="flex items-center justify-between">
                  <dt className="text-muted">المنتجات</dt>
                  <dd>{moneyFromMinor(quote.subtotal)}</dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-muted">الشحن</dt>
                  <dd>{moneyFromMinor(quote.shippingTotal)}</dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-muted">الضرائب</dt>
                  <dd>{moneyFromMinor(quote.taxMinor)}</dd>
                </div>
                {coupon ? (
                  <div className="flex items-center justify-between text-link-deep">
                    <dt className="font-bold">الخصم</dt>
                    <dd className="font-bold">-{moneyFromMinor(coupon.discount)}</dd>
                  </div>
                ) : null}
                <div className="mt-1 flex items-center justify-between border-t border-line pt-2">
                  <dt className="font-head text-[14px] font-extrabold">الإجمالي</dt>
                  <dd className="font-head text-[17px] font-extrabold text-body">
                    {moneyFromMinor(quote.grandTotal - (coupon?.discount?.amount ?? 0))}
                  </dd>
                </div>
              </dl>

              <p className="text-[11.5px] leading-[1.6] text-muted">
                الدفع كاش عند الاستلام. الإجمالي ده اللي هتدفعه للمندوب.
              </p>
            </div>
          ) : null}

          {failure ? (
            <p className="mt-3 rounded-sm bg-danger-tint px-3 py-2 text-[12.5px] font-bold text-danger">
              {failure}
            </p>
          ) : null}

          <Button
            block
            className="mt-3"
            disabled={!canConfirm}
            onClick={confirm}
            aria-busy={placing || undefined}
          >
            {placing ? 'بنسجل الطلب…' : 'تأكيد الطلب'}
          </Button>

          {quote && quote.unavailable.length === 0 ? (
            <p className="mt-2 flex items-center gap-1.5 text-[11.5px] text-muted">
              <Check className="h-3.5 w-3.5 text-link" strokeWidth={2.2} aria-hidden="true" />
              هيتعمل طلب واحد لكل متجر، وكل متجر بيشحن لوحده.
            </p>
          ) : null}
        </aside>
      </div>
    </main>
  );
}
