import { useEffect, useState } from 'react';
import { ArrowRight, Loader2 } from 'lucide-react';

import { createPromo, listPromos, updatePromo } from '../../api/admin';
import { useToast } from '../../context/ToastContext';
import { adminMessage, fieldErrors } from '../../lib/adminError';
import { fromLocalInput, toLocalInput } from '../../lib/adminStatus';
import { navigate } from '../../lib/router';
import { Button } from '../ui/button';
import { AdminLayout } from './AdminLayout';
import { Chips, dayInWords, Field, Section, Toggle } from './fields';
import { ImageField } from './ImageField';

const EMPTY = {
  key: '',
  placement: 'rail',
  tone: 'ink',
  isActive: true,
  image: null,
  alt: '',
  kicker: { ar: '', en: '' },
  title: { ar: '', en: '' },
  sub: { ar: '', en: '' },
  hasOffer: false,
  offer: { label: { ar: '', en: '' }, value: { ar: '', en: '' } },
  targetKind: 'none',
  slug: '',
  q: '',
  href: '',
  startsAt: '',
  endsAt: '',
};

const PLACEMENTS = [
  { value: 'rail', label: 'الشريط' },
  { value: 'merch', label: 'مكان العروض' },
];

const TONES = [
  { value: 'ink', label: 'غامق' },
  { value: 'ink2', label: 'غامق ٢' },
  { value: 'gold', label: 'ذهبي' },
  { value: 'paper', label: 'ورقي' },
  { value: 'link', label: 'أخضر' },
];

const TARGETS = [
  { value: 'none', label: 'من غير وجهة' },
  { value: 'category', label: 'قسم' },
  { value: 'search', label: 'بحث' },
  { value: 'url', label: 'لينك' },
];

function localizedPair(value) {
  const ar = (value.ar || '').trim();
  const en = (value.en || '').trim();

  if (!ar) return null;

  return en ? { ar, en } : { ar };
}

function fromRow(row) {
  const offer = row.offer || null;

  return {
    key: row.key || '',
    placement: row.placement || 'rail',
    tone: row.tone || 'ink',
    isActive: row.isActive !== false,
    image: row.image && row.image.url ? { url: row.image.url, publicId: row.image.publicId } : null,
    alt: (row.image && row.image.alt) || '',
    kicker: { ar: (row.kicker && row.kicker.ar) || '', en: (row.kicker && row.kicker.en) || '' },
    title: { ar: (row.title && row.title.ar) || '', en: (row.title && row.title.en) || '' },
    sub: { ar: (row.sub && row.sub.ar) || '', en: (row.sub && row.sub.en) || '' },
    hasOffer: Boolean(offer),
    offer: {
      label: { ar: (offer && offer.label.ar) || '', en: (offer && offer.label.en) || '' },
      value: { ar: (offer && offer.value.ar) || '', en: (offer && offer.value.en) || '' },
    },
    targetKind: (row.target && row.target.kind) || 'none',
    slug: (row.target && row.target.slug) || '',
    q: (row.target && row.target.q) || '',
    href: (row.target && row.target.href) || '',
    startsAt: toLocalInput(row.startsAt),
    endsAt: toLocalInput(row.endsAt),
  };
}

function bodyFrom(form) {
  return {
    key: form.key.trim(),
    placement: form.placement,
    tone: form.tone,
    isActive: form.isActive,
    image: {
      url: form.image ? form.image.url : '',
      ...(form.image && form.image.publicId ? { publicId: form.image.publicId } : {}),
      ...(form.alt.trim() ? { alt: form.alt.trim() } : {}),
    },
    kicker: localizedPair(form.kicker),
    title: localizedPair(form.title),
    sub: localizedPair(form.sub),
    offer: form.hasOffer
      ? { label: localizedPair(form.offer.label), value: localizedPair(form.offer.value) }
      : null,
    target:
      form.targetKind === 'none'
        ? null
        : form.targetKind === 'category'
          ? { kind: 'category', slug: form.slug.trim() }
          : form.targetKind === 'search'
            ? { kind: 'search', q: form.q.trim() }
            : { kind: 'url', href: form.href.trim() },
    startsAt: fromLocalInput(form.startsAt),
    endsAt: fromLocalInput(form.endsAt),
  };
}

/**
 * One card, everything the API accepts and nothing else.
 *
 * There is no single-card read on the admin API, so the editor takes the row from
 * the list it was opened from. The list is the small thing here; a second read
 * endpoint would buy nothing.
 */
export function PromoEditor({ promoId }) {
  const [form, setForm] = useState(EMPTY);
  const [loading, setLoading] = useState(Boolean(promoId));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [errors, setErrors] = useState({});
  const toast = useToast();

  useEffect(() => {
    if (!promoId) return;

    listPromos()
      .then((rows) => {
        const row = rows.find((item) => item.id === promoId);
        if (!row) {
          setError('الكارت ده مش موجود. يمكن اتشال من حد تاني.');
          return;
        }
        setForm(fromRow(row));
      })
      .catch((problem) => setError(adminMessage(problem)))
      .finally(() => setLoading(false));
  }, [promoId]);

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

  async function save() {
    if (saving) return;

    setSaving(true);
    setError(null);
    setErrors({});

    try {
      const body = bodyFrom(form);
      if (promoId) await updatePromo(promoId, body);
      else await createPromo(body);

      toast.show(promoId ? 'التعديلات اتحفظت' : 'الكارت اتضاف');
      navigate('/admin/promos');
    } catch (problem) {
      setErrors(fieldErrors(problem));
      setError(adminMessage(problem));
    } finally {
      setSaving(false);
    }
  }

  return (
    <AdminLayout
      current="promos"
      title={promoId ? 'تعديل كارت' : 'كارت جديد'}
      subtitle="كل حقل هنا هو اللي الكارت بيترسم بيه على المتجر. اللي مش عايزه سيب مكانه فاضي."
      action={
        <Button type="button" variant="quiet" size="sm" onClick={() => navigate('/admin/promos')}>
          <ArrowRight className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
          رجوع للقائمة
        </Button>
      }
    >
      {loading ? <p className="text-[13px] text-muted">بنحمّل الكارت…</p> : null}

      {error ? (
        <div className="mb-4 rounded-md border border-danger/40 bg-danger-tint p-4 text-[13px] font-bold text-danger">
          {error}
        </div>
      ) : null}

      {!loading ? (
        <div className="flex flex-col gap-4">
          <Section
            title="البطاقة"
            description="الـ key هو اسم الكارت في الكود: حروف صغيرة وأرقام وشرطات بس."
          >
            <Field
              id="key"
              label="key"
              value={form.key}
              onChange={(event) => update('key', event.target.value)}
              placeholder="kitchen"
              error={errors.key}
              dir="ltr"
            />
            <div>
              <span className="mb-1.5 block font-head text-[12.5px] font-extrabold text-muted">
                المكان
              </span>
              <Chips
                value={form.placement}
                onChange={(value) => update('placement', value)}
                options={PLACEMENTS}
                label="المكان"
              />
              {errors.placement ? (
                <p className="mt-1.5 text-[11.5px] font-bold text-danger">{errors.placement}</p>
              ) : null}
            </div>
            <div>
              <span className="mb-1.5 block font-head text-[12.5px] font-extrabold text-muted">
                اللون
              </span>
              <Chips value={form.tone} onChange={(value) => update('tone', value)} options={TONES} label="اللون" />
              {errors.tone ? (
                <p className="mt-1.5 text-[11.5px] font-bold text-danger">{errors.tone}</p>
              ) : null}
            </div>
            <div className="flex items-center justify-between gap-3 rounded-sm bg-surface2 px-3 py-2.5">
              <div>
                <p className="font-head text-[12.5px] font-extrabold text-body">ظاهر على المتجر</p>
                <p className="text-[11.5px] text-muted">لو قفلته، الكارت بيفضل هنا ومش بيظهر للزوار.</p>
              </div>
              <Toggle
                checked={form.isActive}
                onChange={(value) => update('isActive', value)}
                label="ظاهر على المتجر"
              />
            </div>
          </Section>

          <Section title="الصورة" description="الصورة بترفع على Cloudinary، والسيرفر بيحفظ رابطها.">
            <ImageField
              value={form.image}
              onChange={(value) => update('image', value)}
              alt={form.alt}
              onAltChange={(value) => update('alt', value)}
            />
          </Section>

          <Section title="النصوص" description="العربي مطلوب، والإنجليزي اختياري.">
            <Field
              id="kicker-ar"
              label="سطر علوي (عربي)"
              value={form.kicker.ar}
              onChange={(event) => update('kicker.ar', event.target.value)}
              error={errors['kicker.ar']}
            />
            <Field
              id="kicker-en"
              label="سطر علوي (إنجليزي)"
              value={form.kicker.en}
              onChange={(event) => update('kicker.en', event.target.value)}
              error={errors['kicker.en']}
              dir="ltr"
            />
            <Field
              id="title-ar"
              label="العنوان (عربي)"
              value={form.title.ar}
              onChange={(event) => update('title.ar', event.target.value)}
              error={errors['title.ar']}
            />
            <Field
              id="title-en"
              label="العنوان (إنجليزي)"
              value={form.title.en}
              onChange={(event) => update('title.en', event.target.value)}
              error={errors['title.en']}
              dir="ltr"
            />
            <Field
              id="sub-ar"
              label="سطر تحت العنوان (عربي)"
              value={form.sub.ar}
              onChange={(event) => update('sub.ar', event.target.value)}
              error={errors['sub.ar']}
            />
            <Field
              id="sub-en"
              label="سطر تحت العنوان (إنجليزي)"
              value={form.sub.en}
              onChange={(event) => update('sub.en', event.target.value)}
              error={errors['sub.en']}
              dir="ltr"
            />
          </Section>

          <Section title="العرض" description="الشريحة اللي على الكارت، زي «خصم» و«٣٠٪».">
            <div className="flex items-center justify-between gap-3 rounded-sm bg-surface2 px-3 py-2.5 sm:col-span-2">
              <p className="font-head text-[12.5px] font-extrabold text-body">الكارت فيه عرض؟</p>
              <Toggle
                checked={form.hasOffer}
                onChange={(value) => update('hasOffer', value)}
                label="الكارت فيه عرض"
              />
            </div>
            {form.hasOffer ? (
              <>
                <Field
                  id="offer-label-ar"
                  label="نص العرض (عربي)"
                  value={form.offer.label.ar}
                  onChange={(event) => update('offer.label.ar', event.target.value)}
                  error={errors['offer.label.ar']}
                />
                <Field
                  id="offer-value-ar"
                  label="قيمة العرض (عربي)"
                  value={form.offer.value.ar}
                  onChange={(event) => update('offer.value.ar', event.target.value)}
                  error={errors['offer.value.ar']}
                />
              </>
            ) : null}
          </Section>

          <Section title="الوجهة" description="الكارت بيروح فين لما حد يضغط عليه.">
            <div className="sm:col-span-2">
              <Chips
                value={form.targetKind}
                onChange={(value) => update('targetKind', value)}
                options={TARGETS}
                label="الوجهة"
              />
            </div>
            {form.targetKind === 'category' ? (
              <Field
                id="slug"
                label="slug القسم"
                value={form.slug}
                onChange={(event) => update('slug', event.target.value)}
                placeholder="home-kitchen"
                error={errors['target.slug']}
                hint="زي ما هو في شجرة الأقسام."
                dir="ltr"
              />
            ) : null}
            {form.targetKind === 'search' ? (
              <Field
                id="q"
                label="كلمة البحث"
                value={form.q}
                onChange={(event) => update('q', event.target.value)}
                placeholder="سماعات"
                error={errors['target.q']}
              />
            ) : null}
            {form.targetKind === 'url' ? (
              <Field
                id="href"
                label="اللينك"
                value={form.href}
                onChange={(event) => update('href', event.target.value)}
                placeholder="https://"
                error={errors['target.href']}
                hint="https بس. أي حاجة تانية السيرفر بيرفضها."
                dir="ltr"
              />
            ) : null}
          </Section>

          <Section title="المدة" description="سيبها فاضية والكارت يفضل شغّال على طول.">
            <Field
              id="startsAt"
              echo={dayInWords(form.startsAt, 'يبدأ')}
              label="يبدأ"
              type="datetime-local"
              value={form.startsAt}
              onChange={(event) => update('startsAt', event.target.value)}
              error={errors.startsAt}
            />
            <Field
              id="endsAt"
              echo={dayInWords(form.endsAt, 'ينتهي')}
              label="يخلص"
              type="datetime-local"
              value={form.endsAt}
              onChange={(event) => update('endsAt', event.target.value)}
              error={errors.endsAt}
              hint="لازم يكون بعد البداية."
            />
          </Section>

          <div className="sticky bottom-3 flex flex-wrap items-center justify-between gap-3 rounded-md border border-line bg-surface p-3 shadow-2">
            <p className="text-[11.5px] text-muted">الحفظ بيرجعك للقائمة، والترتيب بيتظبط من هناك.</p>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="quiet"
                size="sm"
                onClick={() => navigate('/admin/promos')}
                disabled={saving}
              >
                إلغاء
              </Button>
              <Button type="button" size="sm" onClick={save} disabled={saving}>
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2} aria-hidden="true" />
                ) : null}
                حفظ
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </AdminLayout>
  );
}
