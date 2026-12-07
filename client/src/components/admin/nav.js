import { LayoutDashboard, LayoutGrid, MessageSquare, PenLine, ReceiptText, Store, Tag, Ticket, Users } from 'lucide-react';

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
    label: 'نظرة عامة',
    items: [
      {
        key: 'dashboard',
        route: 'admin-dashboard',
        href: '/admin',
        label: 'لوحة التحكم',
        Icon: LayoutDashboard,
        title: 'لوحة التحكم',
        subtitle: 'السوق كله في شاشة واحدة: اللي بيحصل دلوقتي، واللي مستني قرارك.',
      },
    ],
  },
  {
    id: 'operations',
    label: 'التشغيل',
    items: [
      {
        key: 'messages',
        route: 'admin-messages',
        href: '/admin/messages',
        label: 'الرسائل',
        Icon: MessageSquare,
        title: 'الرسائل والتقييمات',
        subtitle: 'الرسائل والاقتراحات وتقييمات الطلبات في مكان واحد.',
      },
      {
        key: 'orders',
        route: 'admin-orders',
        href: '/admin/orders',
        label: 'الطلبات',
        Icon: ReceiptText,
        title: 'الطلبات',
        subtitle: 'طلبات كل المتاجر في مكان واحد: حالاتها، ومين بيستنى إيه، ومين ورا الطلب.',
      },
    ],
  },
  {
    id: 'storefront',
    label: 'واجهة المتجر',
    items: [
      {
        key: 'promos',
        route: 'admin-promos',
        href: '/admin/promos',
        label: 'كروت العروض',
        Icon: Tag,
        title: 'كروت العروض',
        subtitle: 'الكروت اللي بيشوفها العميل في الشريط ومكان العروض، بترتيبها.',
      },
      {
        key: 'coupons',
        route: 'admin-coupons',
        href: '/admin/coupons',
        label: 'كوبونات الخصم',
        Icon: Ticket,
        title: 'كوبونات الخصم',
        subtitle: 'أكواد بتخصم من إجمالي الطلب، بشروطها وحدود استخدامها.',
      },
      {
        key: 'site-settings',
        route: 'admin-settings',
        href: '/admin/settings',
        label: 'محتوى الموقع',
        Icon: PenLine,
        title: 'محتوى الموقع',
        subtitle: 'كلام المتجر ولينكاته، البانرات، وترتيب أقسام الصفحة الرئيسية.',
      },
      {
        key: 'brand-window',
        route: 'admin-window',
        href: '/admin/merch/window',
        label: 'شباك دكان',
        Icon: Store,
        title: 'شباك دكان',
        subtitle: 'الجملة اللي المتجر بيعرّف نفسه بيها، وشكل الشباك في الصفحة الرئيسية.',
      },
      {
        key: 'blocks',
        route: 'admin-blocks',
        href: '/admin/merch/blocks',
        label: 'أرفف العروض',
        Icon: LayoutGrid,
        title: 'أرفف العروض',
        subtitle: 'أقسام الصفحة الرئيسية: كل رف بقاعدته وترتيبه.',
      },
    ],
  },
  {
    id: 'people',
    label: 'الحسابات',
    items: [
      {
        key: 'users',
        route: 'admin-users',
        href: '/admin/users',
        label: 'الحسابات',
        Icon: Users,
        title: 'الحسابات',
        subtitle: 'كل حساب في السوق: دوره وحالته، وإيقافه أو ترقيته أو مسحه.',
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
