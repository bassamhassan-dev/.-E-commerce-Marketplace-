/** The storefront's view: only the blocks the admin has actually written. */
export function serializeSiteSettings(row) {
  if (!row) return {};

  const out = {};

  if (row.announcement) {
    out.announcement = {
      text: row.announcement.text ?? null,
      href: row.announcement.href ?? null,
      isActive: row.announcement.isActive !== false,
    };
  }

  if (row.promise) {
    out.promise = { ar: row.promise.ar ?? null, en: row.promise.en ?? null };
  }

  if (Array.isArray(row.nav)) {
    out.nav = row.nav.map((link) => ({
      label: link.label,
      href: link.href,
      cat: link.cat ?? null,
      isActive: link.isActive !== false,
    }));
  }

  if (Array.isArray(row.banners)) {
    out.banners = row.banners.map((banner) => ({
      key: banner.key,
      bg: banner.bg,
      badge: { icon: banner.badgeIcon ?? null, text: banner.badgeText ?? null },
      title: {
        first: banner.titleFirst ?? null,
        secondPre: banner.titlePre ?? null,
        secondEm: banner.titleEm ?? null,
      },
      sub: banner.sub ?? null,
      cta: { label: banner.ctaLabel ?? null, href: banner.ctaHref ?? null },
      ghost: { label: banner.ghostLabel ?? null, href: banner.ghostHref ?? null },
      card: {
        tag: banner.cardTag ?? null,
        img: banner.cardImg ?? null,
        alt: banner.cardAlt ?? null,
        foot: banner.cardFoot ?? null,
      },
      isActive: banner.isActive !== false,
    }));
  }

  if (Array.isArray(row.trust)) {
    out.trust = row.trust.map((item) => ({
      icon: item.icon ?? 'check',
      title: item.title,
      text: item.text,
    }));
  }

  if (row.footer) {
    out.footer = {
      about: row.footer.about ?? null,
      note: row.footer.note ?? null,
      columns: Array.isArray(row.footer.columns)
        ? row.footer.columns.map((column) => ({
            title: column.title,
            links: column.links.map((link) => ({ label: link.label, href: link.href })),
          }))
        : null,
      payMethods: Array.isArray(row.footer.payMethods) ? [...row.footer.payMethods] : null,
    };
  }

  if (Array.isArray(row.sections)) {
    out.sections = row.sections
      .map((section) => ({
        key: section.key,
        isVisible: section.isVisible !== false,
        order: section.order,
      }))
      .sort((a, b) => a.order - b.order);
  }

  return out;
}

/** The admin sees the same row, plus when he last changed it. */
export function serializeSiteSettingsAdmin(row) {
  return {
    ...serializeSiteSettings(row),
    updatedAt: row?.updatedAt ?? null,
  };
}
