import { Plus, Save, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';

import {
  loadSellerApplication,
  updateSellerApplication,
  updateSellerShipping,
  updateSellerShippingCompanies,
  updateSellerStore,
} from '../../../api/seller';
import { loadGovernorates } from '../../../api/orders';
import { useToast } from '../../../context/ToastContext';
import { nameOf, toDigits } from '../../../lib/format';
import { Button } from '../../ui/button';
import { SellerLayout } from '../SellerLayout';

/**
 * إعدادات المتجر: the shop's own record, in the seller's hands.
 *
 * Three things live here because they are the three a seller has to be able to
 * change without asking anyone: what the shop is called and says, what it
 * charges to ship and with whom, and the account the market pays into. The last
 * one is read-only on purpose: changing where the money goes after approval is
 * a decision the platform owner has not made yet, so this screen shows the
 * account and says who to ask.
 */

const CARD = 'rounded-lg border border-line bg-surface p-4 shadow-2';
const LABEL = 'mb-1.5 block font-head text-[12.5px] font-extrabold text-muted';
const INPUT =
  'h-[42px] w-full rounded-sm border border-line bg-surface2 px-3 text-[14px] text-body outline-none transition-colors duration-200 hover:border-line-strong focus:border-gold focus:ring-2 focus:ring-gold/25';

function Card({ title, hint, children, action }) {
  return (
    <section className={CARD}>
      {/* On a phone the action drops under the heading at full width instead of
          sitting beside it, where a long label used to run over the title. */}
      <div className="mb-3 flex flex-col gap-2.5 sm:flex-row sm:items-start sm:justify-between sm:gap-2">
        <div className="min-w-0">
          <h2 className="font-head text-[15px] font-extrabold text-body">{title}</h2>
          {hint ? <p className="mt-1 text-[12px] leading-relaxed text-muted">{hint}</p> : null}
        </div>
        {action ? (
          <div className="w-full shrink-0 sm:w-auto [&>button]:w-full sm:[&>button]:w-auto [&>div]:w-full sm:[&>div]:w-auto">
            {action}
          </div>
        ) : null}
      </div>
      {children}
    </section>
  );
}

const pounds = (piasters) => (piasters ? String(piasters / 100) : '');

export function SellerSettingsScreen() {
  const { show } = useToast();

  const [loading, setLoading] = useState(true);
  const [store, setStore] = useState(null);
  const [application, setApplication] = useState(null);
  const [governorates, setGovernorates] = useState([]);
  const [saving, setSaving] = useState('');

  const [details, setDetails] = useState({ name: '', description: '', phone: '' });
  const [rates, setRates] = useState({});
  const [duration, setDuration] = useState({ minDays: '', maxDays: '' });
  const [defaultCompany, setDefaultCompany] = useState('');
  const [companies, setCompanies] = useState([]);
  const [payout, setPayout] = useState({ type: 'wallet', accountName: '', accountNumber: '' });

  const applyStore = useCallback((next) => {
    setStore(next);
    setDetails({
      name: next?.name ?? '',
      description: next?.description ?? '',
      phone: next?.phone ?? '',
    });
    const nextRates = {};
    for (const [slug, amount] of Object.entries(next?.shippingRates ?? {})) {
      nextRates[slug] = pounds(amount);
    }
    setRates(nextRates);
    setDuration({
      minDays: next?.shippingDuration?.minDays ?? '',
      maxDays: next?.shippingDuration?.maxDays ?? '',
    });
    setDefaultCompany(next?.defaultShippingCompany ?? '');
    setCompanies(
      (next?.shippingCompanies ?? []).map((company) => ({
        name: company.name ?? '',
        trackingUrlPattern: company.trackingUrlPattern ?? '',
      })),
    );
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [answer, list] = await Promise.all([loadSellerApplication(), loadGovernorates()]);
      applyStore(answer.store);
      const nextApplication = answer.application ?? null;
      setApplication(nextApplication);
      setPayout((current) => ({
        type: nextApplication?.payoutMethod?.type ?? current.type,
        accountName: nextApplication?.payoutMethod?.accountName ?? current.accountName,
        // The server never sends the number back, only its last four, so the
        // field starts empty and only a fresh number overwrites the stored one.
        accountNumber: '',
      }));
      setGovernorates(list ?? []);
    } catch (error) {
      show(error?.message || 'مش عارفين نجيب بيانات المتجر دلوقتي.');
    } finally {
      setLoading(false);
    }
  }, [applyStore, show]);

  useEffect(() => {
    load();
  }, [load]);

  const save = useCallback(
    async (key, run, done) => {
      setSaving(key);
      try {
        const next = await run();
        if (next) applyStore(next);
        show(done);
      } catch (error) {
        show(error?.message || 'الحفظ مامشيش، جرّب تاني.');
      } finally {
        setSaving('');
      }
    },
    [applyStore, show],
  );

  const saveDetails = () =>
    save(
      'details',
      () =>
        updateSellerStore({
          name: details.name.trim(),
          description: details.description.trim(),
          phone: details.phone.trim(),
        }),
      'بيانات المتجر اتحدثت.',
    );

  const saveShipping = () =>
    save(
      'shipping',
      () => {
        const nextRates = {};
        for (const [slug, value] of Object.entries(rates)) {
          if (value === '' || value === null) continue;
          const amount = Math.round(Number(value) * 100);
          if (Number.isFinite(amount) && amount >= 0) nextRates[slug] = amount;
        }

        const body = { rates: nextRates };
        if (duration.minDays !== '' && duration.maxDays !== '') {
          body.duration = {
            minDays: Number(duration.minDays),
            maxDays: Number(duration.maxDays),
          };
        }
        body.defaultCompany = defaultCompany || null;

        return updateSellerShipping(body);
      },
      'أسعار الشحن اتحدثت.',
    );

  const savePayout = () =>
    save(
      'payout',
      async () => {
        const accountNumber = payout.accountNumber.trim();
        if (!accountNumber) {
          throw new Error('اكتب رقم الحساب اللي الفلوس تتحول عليه.');
        }
        await updateSellerApplication({
          payoutMethod: {
            type: payout.type,
            accountName: payout.accountName.trim(),
            accountNumber,
          },
        });
        await load();
        return null;
      },
      'حساب التحصيل اتحدث.',
    );

  const saveCompanies = () =>
    save(
      'companies',
      () =>
        updateSellerShippingCompanies(
          companies
            .filter((company) => company.name.trim())
            .map((company) => ({
              name: company.name.trim(),
              ...(company.trackingUrlPattern.trim()
                ? { trackingUrlPattern: company.trackingUrlPattern.trim() }
                : {}),
            })),
        ),
      'شركات الشحن اتحدثت.',
    );

  const governorateRows = useMemo(
    () => governorates.slice().sort((a, b) => nameOf(a.name).localeCompare(nameOf(b.name), 'ar')),
    [governorates],
  );

  const controls = (
    <p className="text-[12px] text-muted">
      اللي بتحفظه هنا بيظهر للعميل على طول: الاسم في المتجر، والشحن في صفحة الدفع.
    </p>
  );

  if (loading) {
    return (
      <SellerLayout current="settings" action={controls}>
        <div className={CARD}>
          <p className="text-[13px] text-muted">بنحمّل إعدادات المتجر…</p>
        </div>
      </SellerLayout>
    );
  }

  return (
    <SellerLayout current="settings" action={controls}>
      <div className="grid gap-4">
        <Card
          title="بيانات المتجر"
          hint="الاسم اللي العميل بيشوفه في المتجر، والوصف اللي بيقرا تحت اسمك."
          action={
            <Button type="button" onClick={saveDetails} disabled={saving === 'details'}>
              <Save className="me-1.5 h-4 w-4" strokeWidth={2} aria-hidden="true" />
              {saving === 'details' ? 'بنحفظ…' : 'احفظ البيانات'}
            </Button>
          }
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className={LABEL} htmlFor="storeName">
                اسم المتجر
              </label>
              <input
                id="storeName"
                className={INPUT}
                value={details.name}
                onChange={(event) => setDetails((row) => ({ ...row, name: event.target.value }))}
                maxLength={80}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={LABEL} htmlFor="storeDescription">
                وصف المتجر
              </label>
              <textarea
                id="storeDescription"
                className={`${INPUT} h-[104px] resize-y py-2.5`}
                value={details.description}
                onChange={(event) =>
                  setDetails((row) => ({ ...row, description: event.target.value }))
                }
                maxLength={1000}
              />
              <p className="mt-1 text-[11.5px] text-muted">
                {toDigits(details.description.length)} من ١٠٠٠ حرف
              </p>
            </div>
            <div>
              <label className={LABEL} htmlFor="storePhone">
                رقم المتجر
              </label>
              <input
                id="storePhone"
                className={INPUT}
                value={details.phone}
                onChange={(event) => setDetails((row) => ({ ...row, phone: event.target.value }))}
                inputMode="tel"
                placeholder="01xxxxxxxxx"
              />
              <p className="mt-1 text-[11.5px] text-muted">
                المتجر {store?.status === 'active' ? 'شغال وظاهر للعملاء' : store?.status === 'deactivated' ? 'موقوف ومش ظاهر' : 'لسه محتاج تفعيل'}
              </p>
            </div>
          </div>
        </Card>

        <Card
          title="الشحن"
          hint="السعر لكل محافظة بالجنيه، والمدة اللي بتوعد بيها العميل، وشركتك الافتراضية."
          action={
            <Button type="button" onClick={saveShipping} disabled={saving === 'shipping'}>
              <Save className="me-1.5 h-4 w-4" strokeWidth={2} aria-hidden="true" />
              {saving === 'shipping' ? 'بنحفظ…' : 'احفظ الشحن'}
            </Button>
          }
        >
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className={LABEL} htmlFor="minDays">
                أقل مدة (أيام)
              </label>
              <input
                id="minDays"
                className={INPUT}
                value={duration.minDays}
                onChange={(event) =>
                  setDuration((row) => ({ ...row, minDays: event.target.value }))
                }
                inputMode="numeric"
              />
            </div>
            <div>
              <label className={LABEL} htmlFor="maxDays">
                أطول مدة (أيام)
              </label>
              <input
                id="maxDays"
                className={INPUT}
                value={duration.maxDays}
                onChange={(event) =>
                  setDuration((row) => ({ ...row, maxDays: event.target.value }))
                }
                inputMode="numeric"
              />
            </div>
            <div>
              <label className={LABEL} htmlFor="defaultCompany">
                شركة الشحن الافتراضية
              </label>
              <select
                id="defaultCompany"
                className={INPUT}
                value={defaultCompany}
                onChange={(event) => setDefaultCompany(event.target.value)}
              >
                <option value="">مفيش افتراضية</option>
                {companies
                  .filter((company) => company.name.trim())
                  .map((company) => (
                    <option key={company.name} value={company.name}>
                      {company.name}
                    </option>
                  ))}
              </select>
            </div>
          </div>

          <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {governorateRows.map((row) => (
              <label key={row.code} className="flex items-center justify-between gap-2 rounded-sm border border-line bg-surface2 px-3 py-2">
                <span className="text-[13px] text-body">{nameOf(row.name)}</span>
                <span className="flex items-center gap-1.5">
                  <input
                    className="h-9 w-[84px] rounded-sm border border-line bg-surface px-2 text-[13px] text-body outline-none focus:border-gold"
                    value={rates[row.code] ?? ''}
                    onChange={(event) =>
                      setRates((all) => ({ ...all, [row.code]: event.target.value }))
                    }
                    inputMode="decimal"
                    placeholder="—"
                    aria-label={`سعر الشحن لمحافظة ${nameOf(row.name)}`}
                  />
                  <span className="text-[12px] text-muted">ج.م</span>
                </span>
              </label>
            ))}
          </div>
          <p className="mt-2 text-[11.5px] leading-relaxed text-muted">
            المحافظة اللي من غير سعر مش بتظهر للعميل في الدفع. لو سبتها فاضية، الطلبات منها مش هتوصلك.
          </p>
        </Card>

        <Card
          title="شركات الشحن"
          hint="الأسماء اللي بتشحن بيها، ولها رابط تتبع بيتحط فيه رقم الشحنة مكان {tracking}."
          action={
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCompanies((rows) => [...rows, { name: '', trackingUrlPattern: '' }])}
              >
                <Plus className="me-1.5 h-4 w-4" strokeWidth={2} aria-hidden="true" />
                زوّد شركة
              </Button>
              <Button type="button" onClick={saveCompanies} disabled={saving === 'companies'}>
                <Save className="me-1.5 h-4 w-4" strokeWidth={2} aria-hidden="true" />
                {saving === 'companies' ? 'بنحفظ…' : 'احفظ الشركات'}
              </Button>
            </div>
          }
        >
          {companies.length === 0 ? (
            <p className="text-[13px] text-muted">
              لسه مفيش شركات. من غيرها بتشحن بأي اسم، بس رابط التتبع مش هيبان للعميل.
            </p>
          ) : (
            <div className="grid gap-2">
              {companies.map((company, index) => (
                <div key={index} className="grid gap-2 sm:grid-cols-[1fr_1.4fr_auto]">
                  <input
                    className={INPUT}
                    value={company.name}
                    placeholder="اسم الشركة"
                    aria-label={`اسم الشركة ${index + 1}`}
                    onChange={(event) =>
                      setCompanies((rows) =>
                        rows.map((row, at) =>
                          at === index ? { ...row, name: event.target.value } : row,
                        ),
                      )
                    }
                  />
                  <input
                    className={INPUT}
                    value={company.trackingUrlPattern}
                    placeholder="https://example.com/track/{tracking}"
                    aria-label={`رابط التتبع ${index + 1}`}
                    onChange={(event) =>
                      setCompanies((rows) =>
                        rows.map((row, at) =>
                          at === index ? { ...row, trackingUrlPattern: event.target.value } : row,
                        ),
                      )
                    }
                  />
                  <Button
                    type="button"
                    variant="outline"
                    aria-label={`شيل الشركة ${index + 1}`}
                    onClick={() => setCompanies((rows) => rows.filter((row, at) => at !== index))}
                  >
                    <Trash2 className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card
          title="حساب التحصيل"
          hint="الفلوس بتتحول على الحساب ده. تقدر تغيّره من هنا في أي وقت، والرقم الجديد هو اللي يتحوّل عليه من الطلب اللي بعده."
          action={
            <Button type="button" size="sm" onClick={savePayout} disabled={saving === 'payout'}>
              <Save className="me-1.5 h-4 w-4" strokeWidth={2} aria-hidden="true" />
              {saving === 'payout' ? 'بنحفظ…' : 'احفظ الحساب'}
            </Button>
          }
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1.5">
              <span className="text-[11.5px] text-muted">نوع الحساب</span>
              <select
                className={INPUT}
                value={payout.type}
                onChange={(event) => setPayout((row) => ({ ...row, type: event.target.value }))}
              >
                <option value="wallet">محفظة إلكترونية</option>
                <option value="bank">حساب بنكي</option>
              </select>
            </label>
            <label className="grid gap-1.5">
              <span className="text-[11.5px] text-muted">اسم صاحب الحساب</span>
              <input
                className={INPUT}
                value={payout.accountName}
                onChange={(event) =>
                  setPayout((row) => ({ ...row, accountName: event.target.value }))
                }
              />
            </label>
            <label className="grid gap-1.5 sm:col-span-2">
              <span className="text-[11.5px] text-muted">رقم الحساب</span>
              <input
                className={`${INPUT} font-latin`}
                value={payout.accountNumber}
                placeholder={application?.payoutMethod?.accountNumberMasked || 'رقم المحفظة أو الآيبان'}
                onChange={(event) =>
                  setPayout((row) => ({ ...row, accountNumber: event.target.value }))
                }
              />
              <span className="text-[11.5px] text-muted">
                {application?.payoutMethod?.accountNumberMasked
                  ? `المسجل حالياً ${application.payoutMethod.accountNumberMasked}. سيب الخانة فاضية لو مش عايز تغيّره.`
                  : 'لسه مفيش رقم مسجل.'}
              </span>
            </label>
          </div>
        </Card>
      </div>
    </SellerLayout>
  );
}
