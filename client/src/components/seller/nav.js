import {
  LayoutDashboard,
  MessageCircle,
  Package,
  ReceiptText,
  Store,
  Undo2,
  Upload,
} from 'lucide-react';

/**
 * The seller's rail.
 *
 * One group, one screen, because that is what the shop's panel has today: a
 * rail that promises screens the panel does not have yet is a worse lie than a
 * short one. A new screen is one entry here and one line in the surface.
 *
 * The words are copy keys, not sentences: the rail, the page heading and the
 * browser title all read them through `useCopy`, so the same list reads in
 * Arabic or English without a second list to keep in step.
 */
export const SELLER_NAV = [
  {
    id: 'overview',
    label: 'bo.group.overview',
    items: [
      {
        key: 'dashboard',
        route: 'seller-dashboard',
        href: '/seller',
        label: 'bo.nav.dashboard',
        Icon: LayoutDashboard,
        title: 'bo.nav.dashboard',
        subtitle: 'bo.sub.dashboard',
      },
      {
        key: 'orders',
        badge: 'orders',
        route: 'seller-orders',
        href: '/seller/orders',
        label: 'bo.nav.orders',
        Icon: ReceiptText,
        title: 'bo.nav.orders',
        subtitle: 'bo.sub.orders',
      },
      {
        key: 'import',
        route: 'seller-import',
        href: '/seller/import',
        label: 'bo.nav.import',
        Icon: Upload,
        title: 'bo.nav.importTitle',
        subtitle: 'bo.sub.import',
      },
      {
        key: 'returns',
        badge: 'returns',
        route: 'seller-returns',
        href: '/seller/returns',
        label: 'bo.nav.returns',
        Icon: Undo2,
        title: 'bo.nav.returns',
        subtitle: 'bo.sub.returns',
      },
      {
        key: 'products',
        badge: 'products',
        route: 'seller-products',
        href: '/seller/products',
        label: 'bo.nav.products',
        Icon: Package,
        title: 'bo.nav.products',
        subtitle: 'bo.sub.products',
      },
      {
        key: 'settings',
        route: 'seller-settings',
        href: '/seller/settings',
        label: 'bo.nav.settings',
        Icon: Store,
        title: 'bo.nav.settings',
        subtitle: 'bo.sub.settings',
      },
      {
        key: 'messages',
        badge: 'messages',
        route: 'seller-messages',
        href: '/seller/messages',
        label: 'bo.nav.messages',
        Icon: MessageCircle,
        title: 'bo.nav.messages',
        subtitle: 'bo.sub.messages',
      },
    ],
  },
];

/** The entry a screen is on, with the group it sits under, for the page header. */
export function sellerNavItem(value) {
  for (const group of SELLER_NAV) {
    for (const entry of group.items) {
      if (entry.key === value || entry.route === value) return { ...entry, group: group.label };
    }
  }

  return null;
}
