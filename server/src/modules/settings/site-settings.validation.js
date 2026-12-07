import { z } from 'zod';

import { SITE_HREF_PATTERN } from './site-settings.model.js';

const href = z
  .string()
  .trim()
  .max(300)
  .regex(SITE_HREF_PATTERN, 'Use a #anchor, a /path or an https address');

const label = (max) => z.string().trim().min(1).max(max);

const banner = z.object({
  key: z
    .string()
    .trim()
    .toLowerCase()
    .min(2)
    .max(60)
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and dashes only'),
  bg: z.string().trim().min(1).max(500),
  badgeIcon: z.string().trim().max(20).optional(),
  badgeText: z.string().trim().max(80).optional(),
  titleFirst: z.string().trim().max(80).optional(),
  titlePre: z.string().trim().max(40).optional(),
  titleEm: z.string().trim().max(80).optional(),
  sub: z.string().trim().max(400).optional(),
  ctaLabel: z.string().trim().max(60).optional(),
  ctaHref: href.optional(),
  ghostLabel: z.string().trim().max(60).optional(),
  ghostHref: href.optional(),
  cardTag: z.string().trim().max(80).optional(),
  cardImg: z.string().trim().max(500).optional(),
  cardAlt: z.string().trim().max(160).optional(),
  cardFoot: z.string().trim().max(80).optional(),
  isActive: z.boolean().optional(),
});

const navLink = z.object({
  label: label(40),
  href,
  cat: z.string().trim().max(40).optional(),
  isActive: z.boolean().optional(),
});

const trustItem = z.object({
  icon: z.string().trim().max(20).optional(),
  title: label(60),
  text: label(160),
});

const footerColumn = z.object({
  title: label(40),
  links: z
    .array(z.object({ label: label(60), href }))
    .max(8)
    .default([]),
});

/**
 * One write, and only the blocks the admin actually sent.
 *
 * Each block is replaced whole rather than merged key by key: the admin screen
 * sends the full list it is showing, so a link he deleted has to disappear, and
 * a deep merge would keep it alive. A block left out is untouched.
 */
export const saveSiteSettingsSchema = z
  .object({
    announcement: z
      .object({
        text: z.string().trim().max(160).optional(),
        href: href.optional(),
        isActive: z.boolean().optional(),
      })
      .optional(),
    promise: z
      .object({ ar: z.string().trim().max(160).optional(), en: z.string().trim().max(160).optional() })
      .optional(),
    nav: z.array(navLink).max(10).optional(),
    banners: z.array(banner).max(8).optional(),
    trust: z.array(trustItem).max(6).optional(),
    footer: z
      .object({
        about: z.string().trim().max(240).optional(),
        note: z.string().trim().max(240).optional(),
        columns: z.array(footerColumn).max(6).optional(),
        payMethods: z.array(z.string().trim().max(30)).max(8).optional(),
      })
      .optional(),
    sections: z
      .array(
        z.object({
          key: z.string().trim().min(2).max(40),
          isVisible: z.boolean(),
          order: z.coerce.number().int().min(0).max(200),
        }),
      )
      .max(20)
      // One row per section: a section listed twice would draw twice.
      .refine((list) => new Set(list.map((section) => section.key)).size === list.length, {
        message: 'A section can only appear once',
      })
      .optional(),
  })
  .refine((value) => Object.keys(value).length > 0, { message: 'Nothing to save' });

/** The request shape `validate` expects: one schema per part of the request. */
export const saveSiteSettingsRequestSchema = z.object({ body: saveSiteSettingsSchema });
