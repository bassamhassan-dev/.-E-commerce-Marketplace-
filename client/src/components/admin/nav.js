import {
  LayoutDashboard,
  LayoutGrid,
  MessageSquare,
  Package,
  PenLine,
  ReceiptText,
  Store,
  Tag,
  Ticket,
  Undo2,
  UserPlus,
  Users,
} from 'lucide-react';

/**
 * The panel's map: every screen, in the order an admin thinks about them.
 *
 * It is data rather than markup so the sidebar, the page heading and the
 * browser title can all read one list. A screen that is not in here has no
 * navigation, which is the honest state for a screen that does not exist yet.
 */
export const ADMIN_NAV = Object.freeze([
  {
    id: 'overview',
    label: 'bo.ad.nav.overview',
    items: [
      {
        key: 'dashboard',
        route: 'admin-dashboard',
        href: '/admin',
        label: 'bo.nav.dashboard',
        Icon: LayoutDashboard,
        title: 'bo.nav.dashboard',
        subtitle: 'bo.ad.sub.dashboard',
      },
    ],
  },
  {
    id: 'operations',
    label: 'bo.group.operations',
    items: [
      {
        key: 'messages',
        badge: 'messages',
        route: 'admin-messages',
        href: '/admin/messages',
        label: 'bo.ad.nav.messages',
        Icon: MessageSquare,
        title: 'bo.ad.nav.messagesTitle',
        subtitle: 'bo.ad.sub.messages',
      },
      {
        key: 'applications',
        badge: 'applications',
        route: 'admin-applications',
        href: '/admin/applications',
        label: 'bo.ad.nav.applications',
        Icon: UserPlus,
        title: 'bo.ad.nav.applicationsTitle',
        subtitle: 'bo.ad.sub.applications',
      },
      {
        key: 'returns',
        badge: 'returns',
        route: 'admin-returns',
        href: '/admin/returns',
        label: 'bo.ad.nav.returns',
        Icon: Undo2,
        title: 'bo.ad.nav.returnsTitle',
        subtitle: 'bo.ad.sub.returns',
      },
      {
        key: 'products',
        badge: 'products',
        route: 'admin-products',
        href: '/admin/products',
        label: 'bo.ad.nav.products',
        Icon: Package,
        title: 'bo.ad.nav.productsTitle',
        subtitle: 'bo.ad.sub.products',
      },
      {
        key: 'orders',
        badge: 'orders',
        route: 'admin-orders',
        href: '/admin/orders',
        label: 'bo.nav.orders',
        Icon: ReceiptText,
        title: 'bo.nav.orders',
        subtitle: 'bo.ad.sub.orders',
      },
    ],
  },
  {
    id: 'storefront',
    label: 'bo.group.storefront',
    items: [
      {
        key: 'promos',
        route: 'admin-promos',
        href: '/admin/promos',
        label: 'bo.ad.nav.promos',
        Icon: Tag,
        title: 'bo.ad.nav.promos',
        subtitle: 'bo.ad.sub.promos',
      },
      {
        key: 'coupons',
        route: 'admin-coupons',
        href: '/admin/coupons',
        label: 'bo.ad.nav.coupons',
        Icon: Ticket,
        title: 'bo.ad.nav.coupons',
        subtitle: 'bo.ad.sub.coupons',
      },
      {
        key: 'site-settings',
        route: 'admin-settings',
        href: '/admin/settings',
        label: 'bo.ad.nav.site',
        Icon: PenLine,
        title: 'bo.ad.nav.site',
        subtitle: 'bo.ad.sub.site',
      },
      {
        key: 'brand-window',
        route: 'admin-window',
        href: '/admin/merch/window',
        label: 'bo.ad.nav.window',
        Icon: Store,
        title: 'bo.ad.nav.window',
        subtitle: 'bo.ad.sub.window',
      },
      {
        key: 'blocks',
        route: 'admin-blocks',
        href: '/admin/merch/blocks',
        label: 'bo.ad.nav.blocks',
        Icon: LayoutGrid,
        title: 'bo.ad.nav.blocks',
        subtitle: 'bo.ad.sub.blocks',
      },
    ],
  },
  {
    id: 'people',
    label: 'bo.group.people',
    items: [
      {
        key: 'users',
        route: 'admin-users',
        href: '/admin/users',
        label: 'bo.ad.nav.users',
        Icon: Users,
        title: 'bo.ad.nav.users',
        subtitle: 'bo.ad.sub.users',
      },
    ],
  },
]);

/** The item that owns a route (or a screen key), with its group. */
export function adminNavItem(value) {
  for (const group of ADMIN_NAV) {
    const item = group.items.find((entry) => entry.route === value || entry.key === value);
    if (item) return { ...item, group: group.label };
  }

  return null;
}
