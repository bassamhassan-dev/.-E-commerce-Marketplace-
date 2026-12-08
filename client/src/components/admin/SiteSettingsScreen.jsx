import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';

import { getSiteSettings, saveSiteSettings } from '../../api/admin';
import {
  FOOTER_COLUMNS,
  HERO_SLIDES,
  NAV_LINKS,
  PAY_METHODS,
  TRUST_ITEMS,
} from '../../data/sample';
import { useCopy } from '../../lib/copy';
import { useLanguage } from '../../stores/language';
import { adminMessage } from '../../lib/adminError';
import { FOOTER_ABOUT, HOME_SECTIONS } from '../../lib/site-settings';
import { GoogleLinkRow } from '../account/GoogleLinkRow';
import { Panel } from '../backoffice/Panel';
import { Button } from '../ui/button';
import { AdminLayout } from './AdminLayout';
import { Field, Toggle } from './fields';

/** A seeded slide, in the shape the server stores a banner in. */
function slideToBanner(slide) {
  return {
    key: slide.id,
    bg: slide.bg,
    badgeIcon: slide.badge?.icon,
    badgeText: slide.badge?.text,
    titleFirst: slide.title?.first,
    titlePre: slide.title?.secondPre,
    titleEm: slide.title?.secondEm,
    sub: slide.sub,
    ctaLabel: slide.cta?.label,
    ctaHref: slide.cta?.href,
    ghostLabel: slide.ghost?.label,
    ghostHref: slide.ghost?.href,
    cardTag: slide.card?.tag,
    cardImg: slide.card?.img,
    cardAlt: slide.card?.alt,
    cardFoot: slide.card?.foot,
    isActive: true,
  };
}

/**
 * What the admin sees when nothing has been saved yet.
 *
 * It is the site's own copy, in the same shape a save takes, so the screen opens
 * on the store as it looks today and every field he does not touch saves back
 * the value it already had. Nothing here is invented: it is read from the same
 * defaults the storefront falls back to.
 */

/**
 * One language's words out of the site's own defaults.
 *
 * The storefront keeps a line of copy as a pair, {ar, en}. The admin edits one
 * line in one language, so the pair is read down to the language the panel is
 * in before it reaches a field. Without this a field is handed the pair itself
 * and shows [object Object].
 */
function asText(value, lang) {
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) return value.map((item) => asText(item, lang));
  if (typeof value === 'object') {
    if (typeof value.ar === 'string' || typeof value.en === 'string') {
      return value[lang] ?? value.ar ?? value.en ?? '';
    }

    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, asText(item, lang)]),
    );
  }

  return value;
}

function seed(stored, lang) {
  const raw = {
    announcement: {
      text: stored?.announcement?.text ?? '',
      href: stored?.announcement?.href ?? '',
      isActive: stored?.announcement?.isActive !== false,
    },
    promise: { ar: stored?.promise?.ar ?? '' },
    nav: stored?.nav ?? NAV_LINKS.map((link) => ({ ...link, isActive: true })),
    banners: stored?.banners ?? HERO_SLIDES.map(slideToBanner),
    trust: stored?.trust ?? TRUST_ITEMS,
    footer: {
      about: stored?.footer?.about ?? FOOTER_ABOUT,
      note: stored?.footer?.note ?? '',
      columns: stored?.footer?.columns ?? FOOTER_COLUMNS,
      payMethods: stored?.footer?.payMethods ?? PAY_METHODS,
    },
    sections:
      stored?.sections ??
      HOME_SECTIONS.map((section, index) => ({ ...section, isVisible: true, order: index })),
  };

  /* The Arabic promise is the one block the API takes as a pair, so it keeps
     its shape while every other line comes down to one language. */
  const plain = asText(raw, lang);
  plain.promise = raw.promise;
  return plain;
}

const HREF_HINT = 'bo.ad.site.hrefHint';

/** One row of the editor: the fields, then the controls that move or drop it. */
function RowTools({ busy, onUp, onDown, onRemove, canUp, canDown, removeLabel }) {
  const t = useCopy();

  return (
    <div className="flex items-center gap-1.5">
      <Button type="button" variant="quiet" size="sm" disabled={busy || !canUp} onClick={onUp}>
        <ArrowUp className="h-3.5 w-3.5" strokeWidth={2.2} aria-hidden="true" />
        {t('bo.ad.site.up')}
      </Button>
      <Button type="button" variant="quiet" size="sm" disabled={busy || !canDown} onClick={onDown}>
        <ArrowDown className="h-3.5 w-3.5" strokeWidth={2.2} aria-hidden="true" />
        {t('bo.ad.site.down')}
      </Button>
      <Button type="button" variant="quiet" size="sm" disabled={busy} onClick={onRemove}>
        <Trash2 className="h-3.5 w-3.5" strokeWidth={2.2} aria-hidden="true" />
        {removeLabel}
      </Button>
    </div>
  );
}

/**
 * محتوى الموقع: every word on the storefront the admin owns.
 *
 * Four blocks, saved one at a time, because each is a different decision: the
 * copy, the links, the banners, and the order of the page. Each save sends only
 * its own block, so working on the banners never overwrites a line of copy that
 * was typed somewhere else.
 */
export function SiteSettingsScreen() {
  const t = useCopy();
  const lang = useLanguage((state) => state.lang);
  const [form, setForm] = useState(null);
  const [problem, setProblem] = useState(null);
  const [busy, setBusy] = useState(null);
  const [saved, setSaved] = useState(null);

  useEffect(() => {
    getSiteSettings()
      .then((stored) => setForm(seed(stored, lang)))
      .catch((error) => setProblem(error));
  }, [lang]);

  async function commit(block, blocks) {
    setBusy(block);
    setProblem(null);
    setSaved(null);

    try {
      await saveSiteSettings(blocks);
      setSaved(block);
    } catch (error) {
      setProblem(error);
    } finally {
      setBusy(null);
    }
  }

  const patch = (next) => setForm((current) => ({ ...current, ...next }));

  const move = (list, index, step) => {
    const next = [...list];
    const target = index + step;
    if (target < 0 || target >= next.length) return next;
    [next[index], next[target]] = [next[target], next[index]];
    return next;
  };

  if (problem && !form) {
    return (
      <AdminLayout current="site-settings">
        <Panel title={t('bo.ad.site.title')} hint={t('bo.ad.site.hint')}>
          <p className="text-[13px] font-bold text-danger">{adminMessage(problem)}</p>
        </Panel>
      </AdminLayout>
    );
  }

  if (!form) {
    return (
      <AdminLayout current="site-settings">
        <Panel title={t('bo.ad.site.title')} hint={t('bo.ad.site.hint')}>
          <p className="text-[13px] text-muted">{t('bo.ad.site.loading')}</p>
        </Panel>
      </AdminLayout>
    );
  }

  const savedLine = (block) =>
    saved === block ? (
      <p className="text-[11.5px] font-bold text-link-deep">{t('bo.ad.site.saved')}</p>
    ) : null;

  const errorLine = problem ? (
    <p className="mt-2 text-[11.5px] font-bold text-danger">{adminMessage(problem)}</p>
  ) : null;

  return (
    <AdminLayout current="site-settings">
      <div className="flex flex-col gap-4">
        {/* The admin's own account, not the site's: which Google account is
            bound to the person doing the editing. */}
        <Panel title={t('account.googleTitle')} hint={t('account.googleHint')}>
          <GoogleLinkRow />
        </Panel>

        <Panel title={t('bo.ad.site.copyTitle')} hint={t('bo.ad.site.copyHint')}>
          <div className="grid gap-3">
            <Field
              id="announcement-text"
              label={t('bo.ad.site.ticker')}
              value={form.announcement.text}
              maxLength={160}
              onChange={(event) =>
                patch({ announcement: { ...form.announcement, text: event.target.value } })
              }
              placeholder={t('bo.ad.site.tickerPlaceholder')}
            />
            <Field
              id="announcement-href"
              label={t('bo.ad.site.tickerLink')}
              value={form.announcement.href}
              maxLength={300}
              hint={t(HREF_HINT)}
              onChange={(event) =>
                patch({ announcement: { ...form.announcement, href: event.target.value } })
              }
              placeholder="#grid"
            />
            <div className="flex items-center gap-2">
              <Toggle
                checked={form.announcement.isActive}
                label={t('bo.ad.site.tickerVisible')}
                onChange={() =>
                  patch({
                    announcement: { ...form.announcement, isActive: !form.announcement.isActive },
                  })
                }
              />
              <span className="text-[12.5px] font-bold text-body">
                {t('bo.ad.site.tickerVisible')}
              </span>
            </div>
            <Field
              id="promise-ar"
              label={t('bo.ad.site.tagline')}
              value={form.promise.ar}
              maxLength={160}
              onChange={(event) => patch({ promise: { ar: event.target.value } })}
              placeholder={t('bo.ad.site.taglinePlaceholder')}
            />
            <Field
              id="footer-about"
              label={t('bo.ad.site.footer')}
              value={form.footer.about}
              maxLength={240}
              onChange={(event) => patch({ footer: { ...form.footer, about: event.target.value } })}
            />
            <Field
              id="footer-note"
              label={t('bo.ad.site.footerLine')}
              value={form.footer.note ?? ''}
              maxLength={240}
              onChange={(event) => patch({ footer: { ...form.footer, note: event.target.value } })}
            />
          </div>

          <div className="mt-3 flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              disabled={busy === 'copy'}
              onClick={() =>
                commit('copy', {
                  announcement: {
                    ...form.announcement,
                    text: form.announcement.text.trim(),
                    href: form.announcement.href.trim() || undefined,
                  },
                  promise: { ar: form.promise.ar.trim() },
                  footer: { ...form.footer, note: form.footer.note?.trim() || undefined },
                })
              }
            >
              {busy === 'copy' ? t('bo.ad.site.saving') : t('bo.ad.site.saveCopy')}
            </Button>
            {savedLine('copy')}
          </div>
          {errorLine}
        </Panel>

        <Panel title={t('bo.ad.site.linksTitle')} hint={t('bo.ad.site.linksHint')}>
          <div className="flex flex-col gap-3">
            {form.nav.map((link, index) => (
              <div
                key={`${link.cat ?? 'link'}-${index}`}
                className="rounded-sm border border-line bg-surface2 p-3"
              >
                <div className="grid gap-2 min-[900px]:grid-cols-3">
                  <Field
                    id={`nav-label-${index}`}
                    label={t('bo.ad.site.name')}
                    value={link.label}
                    maxLength={40}
                    onChange={(event) => {
                      const nav = [...form.nav];
                      nav[index] = { ...link, label: event.target.value };
                      patch({ nav });
                    }}
                  />
                  <Field
                    id={`nav-href-${index}`}
                    label={t('bo.ad.site.link')}
                    value={link.href}
                    maxLength={300}
                    onChange={(event) => {
                      const nav = [...form.nav];
                      nav[index] = { ...link, href: event.target.value };
                      patch({ nav });
                    }}
                  />
                  <Field
                    id={`nav-cat-${index}`}
                    label={t('bo.ad.site.category')}
                    value={link.cat ?? ''}
                    maxLength={40}
                    hint={t('bo.ad.site.categoryHint')}
                    onChange={(event) => {
                      const nav = [...form.nav];
                      nav[index] = { ...link, cat: event.target.value || undefined };
                      patch({ nav });
                    }}
                  />
                </div>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Toggle
                      checked={link.isActive !== false}
                      label={
                        link.isActive !== false
                          ? t('bo.ad.site.linkShown')
                          : t('bo.ad.site.linkHidden')
                      }
                      onChange={() => {
                        const nav = [...form.nav];
                        nav[index] = { ...link, isActive: link.isActive === false };
                        patch({ nav });
                      }}
                    />
                    <span className="text-[12px] text-muted">
                      {link.isActive !== false ? t('bo.ad.site.shown') : t('bo.ad.site.hidden')}
                    </span>
                  </div>
                  <RowTools
                    busy={busy === 'nav'}
                    canUp={index > 0}
                    canDown={index < form.nav.length - 1}
                    removeLabel={t('bo.ad.site.remove')}
                    onUp={() => patch({ nav: move(form.nav, index, -1) })}
                    onDown={() => patch({ nav: move(form.nav, index, 1) })}
                    onRemove={() => patch({ nav: form.nav.filter((_, i) => i !== index) })}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={form.nav.length >= 10}
              onClick={() =>
                patch({ nav: [...form.nav, { label: '', href: '#grid', isActive: true }] })
              }
            >
              <Plus className="h-4 w-4" strokeWidth={2.4} aria-hidden="true" />
              {t('bo.ad.site.addLink')}
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={busy === 'nav'}
              onClick={() => commit('nav', { nav: form.nav })}
            >
              {busy === 'nav' ? t('bo.ad.site.saving') : t('bo.ad.site.saveLinks')}
            </Button>
            {savedLine('nav')}
          </div>
          {errorLine}
        </Panel>

        <Panel title={t('bo.ad.site.bannersTitle')} hint={t('bo.ad.site.bannersHint')}>
          <div className="flex flex-col gap-3">
            {form.banners.map((banner, index) => (
              <div
                key={`${banner.key}-${index}`}
                className="rounded-sm border border-line bg-surface2 p-3"
              >
                <div className="grid gap-2 min-[900px]:grid-cols-2">
                  <Field
                    id={`banner-key-${index}`}
                    label={t('bo.ad.site.bannerName')}
                    value={banner.key}
                    maxLength={60}
                    hint={t('bo.ad.site.bannerNameHint')}
                    onChange={(event) => {
                      const banners = [...form.banners];
                      banners[index] = { ...banner, key: event.target.value };
                      patch({ banners });
                    }}
                  />
                  <Field
                    id={`banner-bg-${index}`}
                    label={t('bo.ad.site.image')}
                    value={banner.bg}
                    maxLength={500}
                    onChange={(event) => {
                      const banners = [...form.banners];
                      banners[index] = { ...banner, bg: event.target.value };
                      patch({ banners });
                    }}
                  />
                  <Field
                    id={`banner-title-${index}`}
                    label={t('bo.ad.site.bannerTitle')}
                    value={banner.titleFirst ?? ''}
                    maxLength={80}
                    onChange={(event) => {
                      const banners = [...form.banners];
                      banners[index] = { ...banner, titleFirst: event.target.value };
                      patch({ banners });
                    }}
                  />
                  <Field
                    id={`banner-sub-${index}`}
                    label={t('bo.ad.site.bannerSub')}
                    value={banner.sub ?? ''}
                    maxLength={400}
                    onChange={(event) => {
                      const banners = [...form.banners];
                      banners[index] = { ...banner, sub: event.target.value };
                      patch({ banners });
                    }}
                  />
                  <Field
                    id={`banner-cta-${index}`}
                    label={t('bo.ad.site.buttonText')}
                    value={banner.ctaLabel ?? ''}
                    maxLength={60}
                    onChange={(event) => {
                      const banners = [...form.banners];
                      banners[index] = { ...banner, ctaLabel: event.target.value };
                      patch({ banners });
                    }}
                  />
                  <Field
                    id={`banner-href-${index}`}
                    label={t('bo.ad.site.buttonLink')}
                    value={banner.ctaHref ?? ''}
                    maxLength={300}
                    hint={t(HREF_HINT)}
                    onChange={(event) => {
                      const banners = [...form.banners];
                      banners[index] = { ...banner, ctaHref: event.target.value };
                      patch({ banners });
                    }}
                  />
                </div>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Toggle
                      checked={banner.isActive !== false}
                      label={
                        banner.isActive !== false
                          ? t('bo.ad.site.bannerShown')
                          : t('bo.ad.site.bannerHidden')
                      }
                      onChange={() => {
                        const banners = [...form.banners];
                        banners[index] = { ...banner, isActive: banner.isActive === false };
                        patch({ banners });
                      }}
                    />
                    <span className="text-[12px] text-muted">
                      {banner.isActive !== false ? t('bo.ad.site.shown') : t('bo.ad.site.hidden')}
                    </span>
                  </div>
                  <RowTools
                    busy={busy === 'banners'}
                    canUp={index > 0}
                    canDown={index < form.banners.length - 1}
                    removeLabel={t('bo.ad.site.remove')}
                    onUp={() => patch({ banners: move(form.banners, index, -1) })}
                    onDown={() => patch({ banners: move(form.banners, index, 1) })}
                    onRemove={() => patch({ banners: form.banners.filter((_, i) => i !== index) })}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={form.banners.length >= 8}
              onClick={() =>
                patch({
                  banners: [
                    ...form.banners,
                    {
                      key: `banner-${form.banners.length + 1}`,
                      bg: 'https://res.cloudinary.com/yjarka40/image/upload/dokkan/img/hero-fashion.jpg',
                      titleFirst: '',
                      sub: '',
                      ctaLabel: t('bo.ad.site.ctaDefault'),
                      ctaHref: '#grid',
                      isActive: true,
                    },
                  ],
                })
              }
            >
              <Plus className="h-4 w-4" strokeWidth={2.4} aria-hidden="true" />
              {t('bo.ad.site.addBanner')}
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={busy === 'banners'}
              onClick={() => commit('banners', { banners: form.banners })}
            >
              {busy === 'banners' ? t('bo.ad.site.saving') : t('bo.ad.site.saveBanners')}
            </Button>
            {savedLine('banners')}
          </div>
          {errorLine}
        </Panel>

        <Panel title={t('bo.ad.site.sectionsTitle')} hint={t('bo.ad.site.sectionsHint')}>
          <div className="flex flex-col gap-2">
            {form.sections.map((section, index) => {
              const known = HOME_SECTIONS.find((entry) => entry.key === section.key);

              return (
                <div
                  key={section.key}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-line bg-surface2 px-3 py-2"
                >
                  <div className="flex items-center gap-2">
                    <Toggle
                      checked={section.isVisible !== false}
                      label={t('bo.ad.site.showSection', {
                        name: known ? t(known.label) : section.key,
                      })}
                      onChange={() => {
                        const sections = [...form.sections];
                        sections[index] = {
                          ...section,
                          isVisible: section.isVisible === false,
                        };
                        patch({ sections });
                      }}
                    />
                    <span className="text-[13px] font-bold text-body">
                      {/* The label in the list is a copy key, so it is translated
                          here. Rendering it raw is what put bo.ad.sec.ticker on
                          a back-office row. */}
                      {known ? t(known.label) : section.key}
                    </span>
                  </div>
                  <RowTools
                    busy={busy === 'sections'}
                    canUp={index > 0}
                    canDown={index < form.sections.length - 1}
                    removeLabel={t('bo.ad.site.remove')}
                    onUp={() => patch({ sections: move(form.sections, index, -1) })}
                    onDown={() => patch({ sections: move(form.sections, index, 1) })}
                    onRemove={() =>
                      patch({ sections: form.sections.filter((_, i) => i !== index) })
                    }
                  />
                </div>
              );
            })}
          </div>

          <div className="mt-3 flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              disabled={busy === 'sections'}
              onClick={() =>
                commit('sections', {
                  sections: form.sections.map((section, index) => ({
                    key: section.key,
                    isVisible: section.isVisible !== false,
                    order: index,
                  })),
                })
              }
            >
              {busy === 'sections' ? t('bo.ad.site.saving') : t('bo.ad.site.saveOrder')}
            </Button>
            {savedLine('sections')}
          </div>
          {errorLine}
        </Panel>
      </div>
    </AdminLayout>
  );
}
