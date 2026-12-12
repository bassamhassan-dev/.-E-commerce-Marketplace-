import { Plus, Save, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';

import {
  loadSellerApplication,
  updateSellerPayout,
  updateSellerShipping,
  updateSellerShippingCompanies,
  updateSellerStore,
} from '../../../api/seller';
import { loadGovernorates } from '../../../api/orders';
import { useToast } from '../../../context/ToastContext';
import { useCopy } from '../../../lib/copy';
import { formatCount, nameOf } from '../../../lib/format';
import { GoogleLinkRow } from '../../account/GoogleLinkRow';
import { Button } from '../../ui/button';
import { SellerLayout } from '../SellerLayout';
import { sellerMessage } from '../../../lib/sellerError';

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
  const t = useCopy();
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
  const [payout, setPayout] = useState({
    type: 'wallet',
    accountName: '',
    accountNumber: '',
    password: '',
  });
  /* A refusal about this card stays on it, under the field it is about, until
     the seller edits something or tries again. A toast is gone in 2.4s, and a
     refused password is the one line on this screen nobody can afford to miss. */
  const [payoutError, setPayoutError] = useState('');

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
      show(sellerMessage(error, t, 'bo.set.loadFailed'));
    } finally {
      setLoading(false);
    }
  }, [applyStore, show, t]);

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
        show(sellerMessage(error, t, 'bo.set.saveFailed'));
      } finally {
        setSaving('');
      }
    },
    [applyStore, show, t],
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
      t('bo.set.detailsSaved'),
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
      t('bo.set.shippingSaved'),
    );

  const editPayout = (patch) => {
    setPayoutError('');
    setPayout((row) => ({ ...row, ...patch }));
  };

  const savePayout = async () => {
    /* The field starts empty and shows the last four digits, so an empty field
       means "keep the number I have", exactly as the line under it says. The
       exception is a change of type: a wallet number is not a bank account, and
       neither the screen nor the server carries one across. */
    const accountNumber = payout.accountNumber.trim();
    const saved = application?.payoutMethod ?? null;

    if (!accountNumber && saved?.type && saved.type !== payout.type) {
      setPayoutError(t('bo.set.accountNumberForType'));
      return;
    }
    if (!accountNumber && !saved?.accountNumberMasked) {
      setPayoutError(t('bo.set.accountRequired'));
      return;
    }
    if (!payout.password) {
      setPayoutError(t('bo.set.payoutPasswordRequired'));
      return;
    }

    setPayoutError('');
    setSaving('payout');
    try {
      await updateSellerPayout({
        type: payout.type,
        accountName: payout.accountName.trim(),
        ...(accountNumber ? { accountNumber } : {}),
        password: payout.password,
      });
      setPayout((row) => ({ ...row, accountNumber: '', password: '' }));
      await load();
      show(t('bo.set.payoutSaved'));
    } catch (error) {
      if (error?.code === 'PASSWORD_MISMATCH') setPayoutError(t('bo.set.payoutPasswordWrong'));
      else show(sellerMessage(error, t, 'bo.set.saveFailed'));
    } finally {
      setSaving('');
    }
  };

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
      t('bo.set.companiesSaved'),
    );

  const governorateRows = useMemo(
    () => governorates.slice().sort((a, b) => nameOf(a.name).localeCompare(nameOf(b.name), 'ar')),
    [governorates],
  );

  /* The payout has its own route, so an approved shop can keep it current. Only
     a shop whose application was turned down has nowhere to put it, and the card
     says that instead of offering a save that cannot land. */
  const payoutLocked = !application || application.status === 'rejected';

  const controls = (
    <p className="max-w-[32ch] text-[12px] leading-relaxed text-muted">{t('bo.set.intro')}</p>
  );

  if (loading) {
    return (
      <SellerLayout current="settings" action={controls}>
        <div className={CARD}>
          <p className="text-[13px] text-muted">{t('bo.set.loading')}</p>
        </div>
      </SellerLayout>
    );
  }

  return (
    <SellerLayout current="settings" action={controls}>
      {/* A flex column rather than a grid: a single auto grid track sizes itself
          to the widest line of text, which pushed the cards past the screen on a
          phone. Flex items stretch to the container instead. */}
      <div className="flex flex-col gap-4">
        <Card
          title={t('bo.set.details')}
          hint={t('bo.set.detailsHint')}
          action={
            <Button type="button" onClick={saveDetails} disabled={saving === 'details'}>
              <Save className="me-1.5 h-4 w-4" strokeWidth={2} aria-hidden="true" />
              {saving === 'details' ? t('bo.set.saving') : t('bo.set.saveDetails')}
            </Button>
          }
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className={LABEL} htmlFor="storeName">
                {t('bo.set.storeName')}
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
                {t('bo.set.storeDescription')}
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
                {t('bo.set.chars', { n: formatCount(details.description.length) })}
              </p>
            </div>
            <div>
              <label className={LABEL} htmlFor="storePhone">
                {t('bo.set.storeNumber')}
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
                {t('bo.set.storeState', {
                  state:
                    store?.status === 'active'
                      ? t('bo.set.state.active')
                      : store?.status === 'deactivated'
                        ? t('bo.set.state.off')
                        : t('bo.set.state.pending'),
                })}
              </p>
            </div>
          </div>
        </Card>

        <Card title={t('account.googleTitle')} hint={t('account.googleHint')}>
          <GoogleLinkRow />
        </Card>

        <Card
          title={t('bo.set.shipping')}
          hint={t('bo.set.shippingHint')}
          action={
            <Button type="button" onClick={saveShipping} disabled={saving === 'shipping'}>
              <Save className="me-1.5 h-4 w-4" strokeWidth={2} aria-hidden="true" />
              {saving === 'shipping' ? t('bo.set.saving') : t('bo.set.saveShipping')}
            </Button>
          }
        >
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className={LABEL} htmlFor="minDays">
                {t('bo.set.minDays')}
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
                {t('bo.set.maxDays')}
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
                {t('bo.set.defaultCompany')}
              </label>
              <select
                id="defaultCompany"
                className={INPUT}
                value={defaultCompany}
                onChange={(event) => setDefaultCompany(event.target.value)}
              >
                <option value="">{t('bo.set.noDefault')}</option>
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
              <label
                key={row.code}
                className="flex items-center justify-between gap-2 rounded-sm border border-line bg-surface2 px-3 py-2"
              >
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
                    aria-label={t('bo.set.rateAria', { name: nameOf(row.name) })}
                  />
                  <span className="text-[12px] text-muted">{t('bo.currency')}</span>
                </span>
              </label>
            ))}
          </div>
          <p className="mt-2 text-[11.5px] leading-relaxed text-muted">{t('bo.set.ratesNote')}</p>
        </Card>

        <Card
          title={t('bo.set.companies')}
          hint={t('bo.set.companiesHint', { tracking: '{tracking}' })}
          action={
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() =>
                  setCompanies((rows) => [...rows, { name: '', trackingUrlPattern: '' }])
                }
              >
                <Plus className="me-1.5 h-4 w-4" strokeWidth={2} aria-hidden="true" />
                {t('bo.set.addCompany')}
              </Button>
              <Button type="button" onClick={saveCompanies} disabled={saving === 'companies'}>
                <Save className="me-1.5 h-4 w-4" strokeWidth={2} aria-hidden="true" />
                {saving === 'companies' ? t('bo.set.saving') : t('bo.set.saveCompanies')}
              </Button>
            </div>
          }
        >
          {companies.length === 0 ? (
            <p className="text-[13px] text-muted">{t('bo.set.noCompanies')}</p>
          ) : (
            <div className="grid gap-2">
              {companies.map((company, index) => (
                <div key={index} className="grid gap-2 sm:grid-cols-[1fr_1.4fr_auto]">
                  <input
                    className={INPUT}
                    value={company.name}
                    placeholder={t('bo.set.companyName')}
                    aria-label={t('bo.set.companyNameAria', { n: index + 1 })}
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
                    aria-label={t('bo.set.trackingAria', { n: index + 1 })}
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
                    aria-label={t('bo.set.removeAria', { n: index + 1 })}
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
          title={t('bo.set.payout')}
          hint={payoutLocked ? t('bo.set.payoutLocked') : t('bo.set.payoutHint')}
          action={
            payoutLocked ? null : (
              <Button type="button" size="sm" onClick={savePayout} disabled={saving === 'payout'}>
                <Save className="me-1.5 h-4 w-4" strokeWidth={2} aria-hidden="true" />
                {saving === 'payout' ? t('bo.set.saving') : t('bo.set.savePayout')}
              </Button>
            )
          }
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1.5">
              <span className="text-[11.5px] text-muted">{t('bo.set.accountType')}</span>
              <select
                className={INPUT}
                value={payout.type}
                disabled={payoutLocked}
                onChange={(event) => editPayout({ type: event.target.value })}
              >
                <option value="wallet">{t('bo.set.wallet')}</option>
                <option value="bank">{t('bo.set.bank')}</option>
              </select>
            </label>
            <label className="grid gap-1.5">
              <span className="text-[11.5px] text-muted">{t('bo.set.holder')}</span>
              <input
                className={INPUT}
                value={payout.accountName}
                disabled={payoutLocked}
                onChange={(event) => editPayout({ accountName: event.target.value })}
              />
            </label>
            <label className="grid gap-1.5 sm:col-span-2">
              <span className="text-[11.5px] text-muted">{t('bo.set.accountNumber')}</span>
              <input
                className={`${INPUT} font-latin`}
                value={payout.accountNumber}
                disabled={payoutLocked}
                placeholder={
                  application?.payoutMethod?.accountNumberMasked || t('bo.set.accountPlaceholder')
                }
                onChange={(event) => editPayout({ accountNumber: event.target.value })}
              />
              <span className="text-[11.5px] text-muted">
                {application?.payoutMethod?.accountNumberMasked
                  ? payoutLocked
                    ? t('bo.set.numberOnFile', {
                        masked: application.payoutMethod.accountNumberMasked,
                      })
                    : t('bo.set.currentNumber', {
                        masked: application.payoutMethod.accountNumberMasked,
                      })
                  : t('bo.set.noNumber')}
              </span>
            </label>
            <label className="grid gap-1.5 sm:col-span-2">
              <span className="text-[11.5px] text-muted">{t('bo.set.payoutPassword')}</span>
              <input
                className={INPUT}
                type="password"
                autoComplete="current-password"
                value={payout.password}
                disabled={payoutLocked}
                onChange={(event) => editPayout({ password: event.target.value })}
              />
              <span className="text-[11.5px] text-muted">{t('bo.set.payoutPasswordHint')}</span>
            </label>
            {payoutError ? (
              <p
                role="alert"
                className="rounded-sm bg-danger-tint px-3 py-2 text-[12.5px] font-bold text-danger sm:col-span-2"
              >
                {payoutError}
              </p>
            ) : null}
          </div>
        </Card>
      </div>
    </SellerLayout>
  );
}
