import { useCallback, useEffect, useState } from 'react';

import { request } from './api';
import { FOOTER_COLUMNS, HERO_SLIDES, NAV_LINKS, PAY_METHODS, TRUST_ITEMS } from '../data/sample';

/** The footer's own line, kept here so a site nobody customised reads the same. */
export const FOOTER_ABOUT = 'سوق عربي يختار لك الأفضل، ويوصّله بسرعة.';

/**
 * What the storefront shows until the admin writes something else.
 *
 * This is the site as it is today, and it is the fallback for every read below:
 * a setting that is missing, null, or arrived from a failed request renders
 * exactly this. So the page can never be emptier than it was before the admin
 * had a screen to change it.
 */
export const DEFAULT_SITE_SETTINGS = Object.freeze({
  announcement: null,
  promise: null,
  nav: NAV_LINKS,
  banners: HERO_SLIDES,
  trust: TRUST_ITEMS,
  footer: {
    about: FOOTER_ABOUT,
    note: null,
    columns: FOOTER_COLUMNS,
    payMethods: PAY_METHODS,
  },
  sections: null,
});

/** The homepage's fixed blocks, in the order the page draws them today. */
export const HOME_SECTIONS = Object.freeze([
  { key: 'ticker', label: 'الشريط العلوي' },
  { key: 'hero', label: 'البانر الكبير' },
  { key: 'shelves', label: 'الرفوف' },
  { key: 'bestSellers', label: 'الأكثر مبيعاً' },
  { key: 'window', label: 'شباك دكان' },
  { key: 'promos', label: 'العروض' },
  { key: 'grid', label: 'شبكة المنتجات' },
  { key: 'trust', label: 'سطر الطمأنة' },
]);

const asList = (value, fallback) => (Array.isArray(value) && value.length > 0 ? value : fallback);

/** A banner as stored, in the shape the hero already draws. */
function toSlide(banner) {
  return {
    id: banner.key,
    bg: banner.bg,
    badge: banner.badge ?? { icon: 'sparkles', text: '' },
    title: banner.title ?? {},
    sub: banner.sub ?? '',
    cta: banner.cta ?? { label: '', href: '#grid' },
    ghost: banner.ghost ?? null,
    card: banner.card ?? null,
  };
}

/**
 * The admin's copy over the site's own.
 *
 * Objects merge key by key, so a footer with only an `about` line keeps the
 * columns; lists are taken whole, because a list the admin saved is the list he
 * meant, deletions included. A list that arrives empty is the site's own again:
 * an empty nav would leave the header with nothing to click.
 */
export function mergeSiteSettings(stored) {
  const settings = stored ?? {};

  return {
    announcement: settings.announcement?.text ? settings.announcement : null,
    promise: settings.promise?.ar ? settings.promise : null,
    nav: asList(settings.nav?.filter((link) => link.isActive !== false), DEFAULT_SITE_SETTINGS.nav),
    banners: asList(
      settings.banners?.filter((banner) => banner.isActive !== false).map(toSlide),
      DEFAULT_SITE_SETTINGS.banners,
    ),
    trust: asList(settings.trust, DEFAULT_SITE_SETTINGS.trust),
    footer: {
      about: settings.footer?.about || FOOTER_ABOUT,
      note: settings.footer?.note ?? null,
      columns: asList(settings.footer?.columns, DEFAULT_SITE_SETTINGS.footer.columns),
      payMethods: asList(settings.footer?.payMethods, DEFAULT_SITE_SETTINGS.footer.payMethods),
    },
    sections: Array.isArray(settings.sections) ? settings.sections : null,
  };
}

/**
 * One request for the whole page.
 *
 * Header, footer, hero and trust strip all read the same row, and the page
 * mounts them at once, so the promise is held and shared rather than asked for
 * four times. A failure resolves to the defaults instead of rejecting: the site
 * renders, it just renders its own copy.
 */
let inFlight = null;

export function loadSiteSettings() {
  if (!inFlight) {
    inFlight = request('/api/v1/settings', { auth: false })
      .then((data) => mergeSiteSettings(data?.settings))
      .catch(() => ({ ...DEFAULT_SITE_SETTINGS }));
  }

  return inFlight;
}

/** For the storefront's components: today's copy, replaced when the admin's arrives. */
export function useSiteSettings() {
  const [settings, setSettings] = useState(DEFAULT_SITE_SETTINGS);

  useEffect(() => {
    let alive = true;

    loadSiteSettings().then((next) => {
      if (alive) setSettings(next);
    });

    return () => {
      alive = false;
    };
  }, []);

  return settings;
}

/** The homepage blocks in the admin's order, with the ones he hid left out. */
export function orderedSections(sections) {
  if (!Array.isArray(sections) || sections.length === 0) return HOME_SECTIONS.map((s) => s.key);

  const known = new Map(HOME_SECTIONS.map((section) => [section.key, section]));
  const seen = new Set();
  const ordered = sections
    .filter((section) => known.has(section.key) && section.isVisible !== false)
    .filter((section) => (seen.has(section.key) ? false : seen.add(section.key)))
    .sort((a, b) => a.order - b.order)
    .map((section) => section.key);

  // A block the admin's list never mentions keeps its place after the ones he
  // ordered, so a new section added to the page later still shows up.
  const missing = HOME_SECTIONS.map((section) => section.key).filter(
    (key) => !sections.some((section) => section.key === key),
  );

  return [...ordered, ...missing];
}

/** The admin's screen: read the row as stored, and write the blocks back. */
export function useAdminSiteSettings() {
  const [settings, setSettings] = useState(null);
  const [problem, setProblem] = useState(null);

  const reload = useCallback(() => {
    setProblem(null);

    return request('/api/v1/admin/settings')
      .then((data) => {
        setSettings(data?.settings ?? {});
        return data?.settings ?? {};
      })
      .catch((error) => {
        setProblem(error);
        return null;
      });
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  const save = useCallback(async (blocks) => {
    const data = await request('/api/v1/admin/settings', { method: 'PUT', body: blocks });
    inFlight = null;
    setSettings(data?.settings ?? {});
    return data?.settings ?? {};
  }, []);

  return { settings, problem, reload, save };
}
