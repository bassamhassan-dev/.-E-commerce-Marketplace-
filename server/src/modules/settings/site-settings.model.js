import mongoose from 'mongoose';

/** One row, so the key is what makes it a singleton. */
export const SITE_SETTINGS_KEY = 'site';

const text = (max) => ({ type: String, trim: true, maxlength: max });

/**
 * The link the admin can put behind a line of copy.
 *
 * Only three shapes are allowed, because they are the three that stay inside
 * the site: an anchor on the page, a path in the app, or an https address. A
 * javascript: href pasted into a settings field would run on every visitor's
 * screen, so it never gets stored.
 */
export const SITE_HREF_PATTERN = /^(#[\w-]*|\/[^\s]*|https:\/\/[^\s]+)$/;

const linkSchema = new mongoose.Schema(
  {
    label: { type: String, required: true, trim: true, maxlength: 60 },
    href: { type: String, required: true, trim: true, maxlength: 300, match: SITE_HREF_PATTERN },
  },
  { _id: false },
);

const bannerSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, trim: true, maxlength: 60 },
    // The photo behind the slide. It is a URL rather than an upload here: the
    // seeded banners are files in the client's public folder, and an admin who
    // wants his own points at where it lives.
    bg: { type: String, required: true, trim: true, maxlength: 500 },
    badgeIcon: text(20),
    badgeText: text(80),
    titleFirst: text(80),
    titlePre: text(40),
    titleEm: text(80),
    sub: text(400),
    ctaLabel: text(60),
    ctaHref: { type: String, trim: true, maxlength: 300, match: SITE_HREF_PATTERN },
    ghostLabel: text(60),
    ghostHref: { type: String, trim: true, maxlength: 300, match: SITE_HREF_PATTERN },
    cardTag: text(80),
    cardImg: text(500),
    cardAlt: text(160),
    cardFoot: text(80),
    isActive: { type: Boolean, default: true },
  },
  { _id: false },
);

const navLinkSchema = new mongoose.Schema(
  {
    label: { type: String, required: true, trim: true, maxlength: 40 },
    href: { type: String, required: true, trim: true, maxlength: 300, match: SITE_HREF_PATTERN },
    // The category a nav link opens, when it opens one. The storefront turns it
    // into a filter, so a link without it is a plain link.
    cat: text(40),
    isActive: { type: Boolean, default: true },
  },
  { _id: false },
);

const trustItemSchema = new mongoose.Schema(
  {
    icon: { type: String, trim: true, maxlength: 20, default: 'check' },
    title: { type: String, required: true, trim: true, maxlength: 60 },
    text: { type: String, required: true, trim: true, maxlength: 160 },
  },
  { _id: false },
);

const footerColumnSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 40 },
    links: { type: [linkSchema], default: [] },
  },
  { _id: false },
);

const footerSchema = new mongoose.Schema(
  {
    about: text(240),
    note: text(240),
    columns: { type: [footerColumnSchema], default: undefined },
    payMethods: { type: [text(30)], default: undefined },
  },
  { _id: false },
);

/**
 * One homepage section the admin can move or hide.
 *
 * The key is the section itself and the storefront owns the list of keys: a row
 * here that names a section the page does not have is ignored on the way out,
 * and a section with no row keeps the order it was written with. So the admin's
 * list can be partial and the page still renders.
 */
const sectionSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, trim: true, maxlength: 40 },
    isVisible: { type: Boolean, default: true },
    order: { type: Number, required: true, min: 0, max: 200 },
  },
  { _id: false },
);

/**
 * Everything on the storefront the admin can write himself.
 *
 * Every field here is optional on purpose. The site's own copy is the client's
 * default, and this row only carries what the admin actually changed: a missing
 * field renders today's text, so a half-filled row is a working site rather
 * than a blank one. Nothing in this document is read by the server to make a
 * decision, so it can never break an order or a payment.
 */
const siteSettingsSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, default: SITE_SETTINGS_KEY },
    announcement: {
      type: new mongoose.Schema(
        {
          text: text(160),
          href: { type: String, trim: true, maxlength: 300, match: SITE_HREF_PATTERN },
          isActive: { type: Boolean, default: true },
        },
        { _id: false },
      ),
      default: undefined,
    },
    // The promise line under the header, the one sentence the shop makes about
    // itself on every page.
    promise: {
      type: new mongoose.Schema({ ar: text(160), en: text(160) }, { _id: false }),
      default: undefined,
    },
    nav: { type: [navLinkSchema], default: undefined },
    banners: { type: [bannerSchema], default: undefined },
    trust: { type: [trustItemSchema], default: undefined },
    footer: { type: footerSchema, default: undefined },
    sections: { type: [sectionSchema], default: undefined },
  },
  { timestamps: true },
);

// Registered once: the validation schema imports this file too, and a second
// registration in the same process throws.
export const SiteSettings =
  mongoose.models.SiteSettings || mongoose.model('SiteSettings', siteSettingsSchema);
