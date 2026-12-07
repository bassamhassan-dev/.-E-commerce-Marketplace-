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
 */
export const SELLER_NAV = [
  {
    id: 'overview',
    label: 'نظرة عامة',
    items: [
      {
        key: 'dashboard',
        route: 'seller-dashboard',
        href: '/seller',
        label: 'لوحة التحكم',
        Icon: LayoutDashboard,
        title: 'لوحة التحكم',
        subtitle: 'متجرك في شاشة واحدة: اللي بيحصل النهارده، واللي مستني منك.',
      },
      {
        key: 'orders',
        route: 'seller-orders',
        href: '/seller/orders',
        label: 'الطلبات',
        Icon: ReceiptText,
        title: 'الطلبات',
        subtitle: 'طلبات متجرك بحالتها، ومن هنا تقبلها وتشحنها وتسلّمها.',
      },
      {
        key: 'import',
        route: 'seller-import',
        href: '/seller/import',
        label: 'رفع بملف',
        Icon: Upload,
        title: 'ارفع منتجاتك بملف',
        subtitle: 'شيت فيه منتجاتك، بنقراه ونسود لك الوصف، وانت بتراجع قبل النشر.',
      },
      {
        key: 'returns',
        route: 'seller-returns',
        href: '/seller/returns',
        label: 'المرتجعات',
        Icon: Undo2,
        title: 'المرتجعات',
        subtitle: 'الطلبات اللي العملاء عايزين يرجّعوها، وقرارك في كل واحدة.',
      },
      {
        key: 'products',
        route: 'seller-products',
        href: '/seller/products',
        label: 'المنتجات',
        Icon: Package,
        title: 'المنتجات',
        subtitle: 'كل منتجات متجرك وحالة كل واحد فيها، والنشر بإيدك.',
      },
      {
        key: 'settings',
        route: 'seller-settings',
        href: '/seller/settings',
        label: 'الإعدادات',
        Icon: Store,
        title: 'الإعدادات',
        subtitle: 'بيانات متجرك، وأسعار الشحن، وشركات الشحن، وحساب التحصيل.',
      },
      {
        key: 'messages',
        route: 'seller-messages',
        href: '/seller/messages',
        label: 'الرسائل',
        Icon: MessageCircle,
        title: 'الرسائل',
        subtitle: 'أسئلة العملاء عن منتجاتك، وردودك عليهم في مكان واحد.',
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
