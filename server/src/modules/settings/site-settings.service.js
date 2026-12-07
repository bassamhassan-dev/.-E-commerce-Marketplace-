import { recordAuditEntry } from '../audit/audit-log.service.js';
import { SITE_SETTINGS_KEY, SiteSettings } from './site-settings.model.js';

/** The blocks this document holds, in the order the admin screen shows them. */
export const SITE_SETTINGS_BLOCKS = Object.freeze([
  'announcement',
  'promise',
  'nav',
  'banners',
  'trust',
  'footer',
  'sections',
]);

/**
 * The site's own words: read by the storefront, written by the admin.
 *
 * There is no logic here beyond keeping one row and saying who changed it. The
 * storefront merges what comes back over its built-in copy, so this service can
 * answer with an empty object and the site still reads correctly.
 */
export function createSiteSettingsService() {
  async function get() {
    return SiteSettings.findOne({ key: SITE_SETTINGS_KEY }).lean();
  }

  async function save({ admin, data }) {
    const blocks = Object.keys(data).filter((block) => SITE_SETTINGS_BLOCKS.includes(block));

    const row = await SiteSettings.findOneAndUpdate(
      { key: SITE_SETTINGS_KEY },
      { $set: blocks.reduce((set, block) => ({ ...set, [block]: data[block] }), {}) },
      { new: true, upsert: true, setDefaultsOnInsert: true, runValidators: true },
    );

    await recordAuditEntry({
      actor: admin,
      action: 'siteSettings.save',
      resourceType: 'SiteSettings',
      resourceId: row._id,
      metadata: { blocks },
    });

    return row;
  }

  return { get, save };
}
