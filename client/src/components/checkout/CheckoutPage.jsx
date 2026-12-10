import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, MapPin, Store } from 'lucide-react';

import {
  createAddress,
  loadAddresses,
  loadGovernorates,
  lookupOrderByKey,
  placeOrder,
  quoteCart,
  quoteCoupon,
} from '../../api/orders';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useToast } from '../../context/ToastContext';
import { copyOr, answerWasLost, checkoutMessage } from '../../lib/checkoutError';
import { reconcileCheckout } from '../../lib/checkoutReconcile';
import { useCopy } from '../../lib/copy';
import { moneyFromMinor, nameOf, toDigits } from '../../lib/format';
import { quoteDiscountMinor, quoteTotalMinor } from '../../lib/quote';
import { readLanguage } from '../../stores/language';
import { deliveryText } from '../../lib/orderStatus';
import { navigate } from '../../lib/router';
import { cn } from '../../lib/utils';
import { Button } from '../ui/button';

import { checkout } from '../../lib/copy/checkout';
import { registerCopy } from '../../lib/copy';

/* This screen's words come with its chunk: the storefront carries none of them. */
registerCopy(checkout);

const PHONE = /^(?:\+20|0020|0)?1[0125]\d{8}$/;

/** Each refusal the coupon can answer with, said the way a buyer reads it. */
const COUPON_MESSAGES = {
  COUPON_INVALID: 'checkout.coupon.invalid',
  COUPON_INACTIVE: 'checkout.coupon.inactive',
  COUPON_NOT_STARTED: 'checkout.coupon.notStarted',
  COUPON_EXPIRED: 'checkout.coupon.expired',
  COUPON_MIN_ORDER: 'checkout.coupon.minOrder',
  COUPON_USED_UP: 'checkout.coupon.usedUp',
  COUPON_USER_LIMIT: 'checkout.coupon.userLimit',
};

/* Outside a component there is no hook to read, so these helpers ask the
   language store directly. */
const say = (key) => copyOr(readLanguage(), key);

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
  const t = useCopy();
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
  const [checking, setChecking] = useState(false);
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
      if (found) return nameOf(found.name);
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
      quoteCart(governorate, coupon?.code)
        .then((next) => {
          if (!alive) return;
          setQuote(next);
          // A code the server will not price is dropped here, so the page never
          // shows a discount the order would not honour.
          if (next.couponError) {
            setCoupon(null);
            setCouponError(
              COUPON_MESSAGES[next.couponError]
                ? say(COUPON_MESSAGES[next.couponError])
                : say('checkout.coupon.notForOrder'),
            );
          }
        })
        .catch((error) => {
          if (!alive) return;
          setQuote(null);
          setQuoteError(checkoutMessage(error, readLanguage()));
        })
        .finally(() => {
          if (alive) setQuoting(false);
        });
    }, 150);

    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [governorate, itemCount, coupon?.code]);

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
  /* A zero total is not something to confirm, and neither is a cart the server
     would not price. The number on this screen is the server's own. */
  const canConfirm =
    !placing &&
    !quoting &&
    Boolean(quote) &&
    nothingToFix &&
    addressReady &&
    phoneReady &&
    quoteTotalMinor(quote) > 0;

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
      setCouponError(
        problem?.code ? say(COUPON_MESSAGES[problem.code]) : say('checkout.coupon.notForOrder'),
      );
    } finally {
      setCouponBusy(false);
    }
  };

  /** The order is the buyer's own success, however late its answer arrived. */
  const done = (order) => {
    cart.reset();
    show(t('checkout.placed'));
    navigate('/orders/' + order.id);
  };

  const confirm = async () => {
    setFailure(null);
    setChecking(false);
    setPlacing(true);

    // The key belongs to this attempt, not to this press: a retry after a lost
    // answer carries the same one, which is what makes a second order
    // impossible on the server.
    const key = idempotencyKey.current;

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
        idempotencyKey: key,
      });

      done(order);
    } catch (error) {
      /* A timeout or a dropped answer is not a failure: the order may have been
         made and only its answer lost. The server is asked about the key before
         the buyer is told anything, and the wait says what it is doing. */
      if (answerWasLost(error)) {
        setChecking(true);
        const { order, checked } = await reconcileCheckout({ key, lookup: lookupOrderByKey });
        setChecking(false);

        if (order) {
          done(order);
          return;
        }

        setFailure(say(checked ? 'checkout.err.notPlaced' : 'checkout.err.unconfirmed'));
        return;
      }

      setFailure(checkoutMessage(error, readLanguage()));
      if (error.code === 'CART_EMPTY') cart.refresh();
    } finally {
      setPlacing(false);
    }
  };

  /* The cart arrives from the API, so on a cold load it is empty for one round
     trip before it is empty because there is nothing in it. Saying "nothing to
     buy" in that gap told a signed-in shopper with a full cart that their cart
     was gone. */
  if (status === 'loading' || cart.loading) {
    return (
      <main className="mx-auto w-full max-w-[1080px] px-5 py-16 max-[560px]:px-3.5">
        <p className="text-[14px] text-muted">{t('checkout.preparing')}</p>
      </main>
    );
  }

  if (cart.items.length === 0) {
    return (
      <main className="mx-auto w-full max-w-[720px] px-5 py-16 text-center max-[560px]:px-3.5">
        <h1 className="text-[22px] font-extrabold">{t('checkout.emptyTitle')}</h1>
        <p className="mt-2 text-[14px] text-muted">{t('checkout.emptyBody')}</p>
        <Button className="mt-6" onClick={() => navigate('/')}>
          {t('checkout.backToMarket')}
        </Button>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-[1080px] px-5 py-10 max-[560px]:px-3.5">
      <h1 className="text-[26px] font-extrabold">{t('checkout.title')}</h1>
      <p className="mt-1.5 text-[14px] text-muted">{t('checkout.subtitle')}</p>

      <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex flex-col gap-4">
          <section className="rounded-lg border border-line bg-surface p-4 shadow-2">
            <h2 className="font-head text-[15px] font-extrabold">{t('checkout.addressTitle')}</h2>

            {addresses === null ? (
              <p className="mt-3 text-[13px] text-muted">{t('checkout.addressesLoading')}</p>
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
                          <span className="text-[11px] text-muted">{t('checkout.default')}</span>
                        ) : null}
                      </span>
                      <span className="mt-1 block text-[12.5px] text-muted">
                        {address.street}
                        {address.building
                          ? t('checkout.buildingPart', { n: address.building })
                          : ''}
                        {t('order.listSep')}
                        {address.city}
                        {t('order.listSep')}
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
                    {t('checkout.newAddress')}
                  </button>
                </li>
              </ul>
            )}

            {addingNew ? (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <Field
                  id="recipientName"
                  label={t('checkout.field.name')}
                  value={form.recipientName}
                  onChange={editForm('recipientName')}
                  placeholder={t('checkout.field.namePlaceholder')}
                />
                <Field
                  id="addressPhone"
                  label={t('checkout.field.phone')}
                  value={form.phone}
                  onChange={editForm('phone')}
                  placeholder="01xxxxxxxxx"
                  inputMode="tel"
                  invalid={Boolean(form.phone) && !PHONE.test(digits(form.phone))}
                  hint={t('checkout.field.phoneHint')}
                />
                <div>
                  <label
                    htmlFor="governorate"
                    className="mb-1.5 block font-head text-[12.5px] font-extrabold text-muted"
                  >
                    {t('checkout.field.governorate')}
                  </label>
                  <select
                    id="governorate"
                    value={form.governorate}
                    onChange={editForm('governorate')}
                    className="h-[44px] w-full rounded-sm border border-line bg-surface2 px-3 text-[14px] text-body outline-none transition-colors duration-200 hover:border-line-strong focus:border-gold focus:ring-2 focus:ring-gold/25"
                  >
                    <option value="">{t('checkout.field.chooseGovernorate')}</option>
                    {governorates.map((row) => (
                      <option key={row.code} value={row.code}>
                        {nameOf(row.name)}
                      </option>
                    ))}
                  </select>
                </div>
                <Field
                  id="city"
                  label={t('checkout.field.city')}
                  value={form.city}
                  onChange={editForm('city')}
                  placeholder={t('checkout.field.cityPlaceholder')}
                />
                <div className="sm:col-span-2">
                  <Field
                    id="street"
                    label={t('checkout.field.street')}
                    value={form.street}
                    onChange={editForm('street')}
                    placeholder={t('checkout.field.streetPlaceholder')}
                  />
                </div>
                <Field
                  id="building"
                  label={t('checkout.field.building')}
                  value={form.building}
                  onChange={editForm('building')}
                />
                <Field
                  id="floor"
                  label={t('checkout.field.floor')}
                  value={form.floor}
                  onChange={editForm('floor')}
                />
                <Field
                  id="apartment"
                  label={t('checkout.field.apartment')}
                  value={form.apartment}
                  onChange={editForm('apartment')}
                />
                <Field
                  id="addressNotes"
                  label={t('checkout.field.addressNotes')}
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
                  {t('checkout.saveAddress')}
                </label>
              </div>
            ) : null}
          </section>

          <section className="rounded-lg border border-line bg-surface p-4 shadow-2">
            <h2 className="font-head text-[15px] font-extrabold">{t('checkout.contactTitle')}</h2>
            <p className="mt-1 text-[12px] text-muted">{t('checkout.contactNote')}</p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <Field
                id="contactPhone"
                label={t('checkout.field.contactPhone')}
                value={contactPhone}
                onChange={(event) => {
                  setPhoneTouched(true);
                  setContactPhone(event.target.value);
                }}
                placeholder="01xxxxxxxxx"
                inputMode="tel"
                invalid={Boolean(contactPhone) && !phoneReady}
                hint={phoneReady ? undefined : t('checkout.field.phoneInvalid')}
              />
              <Field
                id="note"
                label={t('checkout.field.orderNote')}
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder={t('checkout.field.orderNotePlaceholder')}
              />
            </div>
          </section>
        </div>

        <aside className="h-fit rounded-lg border border-line bg-surface p-4 shadow-2 lg:sticky lg:top-[120px]">
          <h2 className="font-head text-[15px] font-extrabold">{t('checkout.priceTitle')}</h2>

          {!governorate ? (
            <p className="mt-3 text-[13px] text-muted">{t('checkout.needAddress')}</p>
          ) : quoting ? (
            <p className="mt-3 text-[13px] text-muted">{t('checkout.shippingLoading')}</p>
          ) : quoteError ? (
            <p className="mt-3 rounded-sm bg-danger-tint px-3 py-2 text-[12.5px] font-bold text-danger">
              {quoteError}
            </p>
          ) : quote ? (
            <div className="mt-3 flex flex-col gap-3">
              {quote.stores.map((group) => (
                <div key={group.store.id} className="rounded-sm border border-line p-3">
                  {/* Whose lines these are: the summary is grouped by store, so
                      each group says the store's name instead of leaving the
                      buyer to guess which shop a line belongs to. */}
                  <p className="flex items-center gap-1.5 text-[13px] font-extrabold">
                    <Store
                      className="h-3.5 w-3.5 shrink-0 text-gold-deep"
                      strokeWidth={1.9}
                      aria-hidden="true"
                    />
                    <span className="min-w-0 truncate">
                      {nameOf(group.store.name) || t('checkout.storeFallback')}
                    </span>
                  </p>
                  <ul className="mt-1.5 flex flex-col gap-1">
                    {group.items.map((line) => (
                      <li
                        key={line.productId + line.variantId}
                        className="flex items-start justify-between gap-2 text-[12.5px] text-muted"
                      >
                        <span className="min-w-0 truncate">
                          {nameOf(line.name) || t('checkout.itemFallback')} ×{' '}
                          {toDigits(line.quantity)}
                        </span>
                        <span className="shrink-0">{moneyFromMinor(line.lineTotal)}</span>
                      </li>
                    ))}
                  </ul>
                  <dl className="mt-2 flex flex-col gap-1 border-t border-line pt-2 text-[12.5px]">
                    <div className="flex items-center justify-between">
                      <dt className="text-muted">{t('checkout.shipping')}</dt>
                      <dd>{moneyFromMinor(group.shippingFee)}</dd>
                    </div>
                    <div className="flex items-center justify-between">
                      <dt className="text-muted">{t('checkout.window')}</dt>
                      <dd>{deliveryText(group.deliveryDays)}</dd>
                    </div>
                  </dl>
                </div>
              ))}

              {quote.unavailable.length ? (
                <div className="rounded-sm bg-danger-tint px-3 py-2 text-[12px] font-bold text-danger">
                  <p>{t('checkout.blockedLines')}</p>
                  <ul className="mt-1 list-disc ps-4">
                    {quote.unavailable.map((row) => (
                      <li key={row.productId + row.variantId}>{row.message}</li>
                    ))}
                  </ul>
                </div>
              ) : null}

              <div className="border-t border-line pt-2">
                <p className="mb-1.5 font-head text-[12.5px] font-extrabold text-muted">
                  {t('checkout.couponLabel')}
                </p>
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
                      {t('checkout.couponRemove')}
                    </button>
                  </div>
                ) : (
                  <div className="flex items-start gap-2">
                    <input
                      id="coupon"
                      name="coupon"
                      aria-label={t('checkout.couponLabel')}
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
                      {couponBusy ? t('checkout.couponChecking') : t('checkout.couponApply')}
                    </Button>
                  </div>
                )}
                {couponError ? (
                  <p className="mt-1.5 text-[11.5px] font-bold text-danger">{couponError}</p>
                ) : null}
              </div>

              <dl className="flex flex-col gap-1.5 border-t border-line pt-2 text-[13px]">
                <div className="flex items-center justify-between">
                  <dt className="text-muted">{t('checkout.products')}</dt>
                  <dd>{moneyFromMinor(quote.subtotal)}</dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-muted">{t('checkout.shipping')}</dt>
                  <dd>{moneyFromMinor(quote.shippingTotal)}</dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-muted">{t('checkout.taxes')}</dt>
                  <dd>{moneyFromMinor(quote.taxMinor)}</dd>
                </div>
                {quote.coupon ? (
                  <div className="flex items-center justify-between text-link-deep">
                    <dt className="flex items-center gap-1.5 font-bold">
                      {t('checkout.discount')}
                      <span className="rounded-pill bg-link-tint px-1.5 py-0.5 font-head text-[10.5px] font-extrabold">
                        {quote.coupon.code}
                      </span>
                    </dt>
                    <dd className="font-bold">-{moneyFromMinor(quoteDiscountMinor(quote))}</dd>
                  </div>
                ) : null}
                <div className="mt-1 flex items-center justify-between border-t border-line pt-2">
                  <dt className="font-head text-[14px] font-extrabold">{t('checkout.total')}</dt>
                  <dd className="font-head text-[17px] font-extrabold text-body">
                    {moneyFromMinor(quoteTotalMinor(quote))}
                  </dd>
                </div>
              </dl>

              <p className="text-[11.5px] leading-[1.6] text-muted">{t('checkout.codNote')}</p>
            </div>
          ) : null}

          {checking ? (
            <p
              role="status"
              className="mt-3 rounded-sm bg-surface2 px-3 py-2 text-[12.5px] font-bold text-muted"
            >
              {t('checkout.checkingNote')}
            </p>
          ) : null}

          {failure ? (
            <p
              role="alert"
              className="mt-3 rounded-sm bg-danger-tint px-3 py-2 text-[12.5px] font-bold text-danger"
            >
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
            {checking
              ? t('checkout.checking')
              : placing
                ? t('checkout.placing')
                : t('checkout.confirm')}
          </Button>

          {quote && quote.unavailable.length === 0 ? (
            <p className="mt-2 flex items-center gap-1.5 text-[11.5px] text-muted">
              <Check className="h-3.5 w-3.5 text-link" strokeWidth={2.2} aria-hidden="true" />
              {t('checkout.splitNote')}
            </p>
          ) : null}
        </aside>
      </div>
    </main>
  );
}
