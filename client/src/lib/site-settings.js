import { useCallback, useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { request } from './api';
import { earlyBody } from './early-data';
import { FOOTER_COLUMNS, HERO_SLIDES, NAV_LINKS, PAY_METHODS, TRUST_ITEMS } from '../data/sample';

/** The footer's own line, kept here so a site nobody customised reads the same. */
export const FOOTER_ABOUT = {
  ar: 'سوق عربي يختار لك الأفضل، ويوصّله بسرعة.',
  en: 'An Arabic marketplace that picks the best for you and gets it there fast.',
};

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
  { key: 'ticker', label: 'bo.ad.sec.ticker' },
  { key: 'hero', label: 'bo.ad.sec.hero' },
  { key: 'shelves', label: 'bo.ad.sec.shelves' },
  { key: 'bestSellers', label: 'bo.ad.sec.bestSellers' },
  { key: 'window', label: 'bo.ad.sec.window' },
  { key: 'promos', label: 'bo.ad.sec.promos' },
  { key: 'grid', label: 'bo.ad.sec.grid' },
  { key: 'trust', label: 'bo.ad.sec.trust' },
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
export const SITE_SETTINGS_KEY = ['site-settings'];

/**
 * The row the boot script in index.html already asked for.
 *
 * `request` unwraps `{ data }` and the boot holds the whole body, so the early
 * one is unwrapped here: both arrive as the row itself, and a page whose boot
 * never ran asks exactly as it did before.
 */
export const BOOT_SETTINGS_PATH = '/api/v1/settings';

export async function loadSiteSettings() {
  const early = await earlyBody('settings');
  if (early && early.data !== undefined) return early.data;

  return request(BOOT_SETTINGS_PATH, { auth: false });
}

/**
 * The admin's copy, read once and shared.
 *
 * Header, footer, hero and trust strip all read the same row and mount at the
 * same moment, so this is one cached read rather than four requests. The
 * built-in copy is the placeholder, so the first paint is the site as it looks
 * today and the admin's words arrive over it.
 */
export function useSiteSettings() {
  const { data } = useQuery({
    queryKey: SITE_SETTINGS_KEY,
    queryFn: () => loadSiteSettings().then((payload) => mergeSiteSettings(payload?.settings)),
    placeholderData: DEFAULT_SITE_SETTINGS,
    staleTime: 5 * 60 * 1000,
  });

  return data ?? DEFAULT_SITE_SETTINGS;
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
  const queryClient = useQueryClient();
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
    await queryClient.invalidateQueries({ queryKey: SITE_SETTINGS_KEY });
    setSettings(data?.settings ?? {});
    return data?.settings ?? {};
  }, [queryClient]);

  return { settings, problem, reload, save };
}
