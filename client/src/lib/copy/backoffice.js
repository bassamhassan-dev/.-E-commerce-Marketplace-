/**
 * The back office: the seller panel and the admin panel.
 *
 * The storefront has spoken both languages since its copy layer landed. These
 * screens never did: their words were typed straight into the components, so a
 * seller who reads English still gets an Arabic rail and an Arabic page title.
 *
 * Arabic is copied character for character from the screens it came from, so
 * nothing changes for the Arabic reader while the English is filled in beside
 * it. The keys are grouped by where the words appear: `rail` for the switch
 * itself, `panel` for the mark at the top of the rail, `group` for the heading
 * over a set of screens, and `nav` for one screen's label, page title and the
 * line under it.
 */
export const backoffice = {
  'bo.rail.label': { ar: 'شاشات اللوحة', en: 'Panel screens' },
  'bo.panel.seller': { ar: 'لوحة البائع', en: 'Seller panel' },
  'bo.panel.admin': { ar: 'لوحة الإدارة', en: 'Admin panel' },
  'bo.panel.store': { ar: 'المتجر', en: 'The shop' },
  'bo.panel.logout': { ar: 'خروج', en: 'Sign out' },
  'bo.panel.logoutAsk': { ar: 'تسجيل الخروج؟', en: 'Sign out?' },

  'bo.group.overview': { ar: 'نظرة عامة', en: 'Overview' },

  'bo.nav.dashboard': { ar: 'لوحة التحكم', en: 'Dashboard' },
  'bo.sub.dashboard': {
    ar: 'متجرك في شاشة واحدة: اللي بيحصل النهارده، واللي مستني منك.',
    en: 'Your shop on one screen: what is happening today, and what is waiting for you.',
  },
  'bo.nav.orders': { ar: 'الطلبات', en: 'Orders' },
  'bo.sub.orders': {
    ar: 'طلبات متجرك بحالتها، ومن هنا تقبلها وتشحنها وتسلّمها.',
    en: "Your shop's orders with their status: accept, ship and deliver them from here.",
  },
  'bo.nav.import': { ar: 'رفع بملف', en: 'Import a file' },
  'bo.nav.importTitle': { ar: 'ارفع منتجاتك بملف', en: 'Upload your products by file' },
  'bo.sub.import': {
    ar: 'شيت فيه منتجاتك، بنقراه ونسود لك الوصف، وانت بتراجع قبل النشر.',
    en: 'A sheet of your products: we read it and draft the description, and you review before anything is published.',
  },
  'bo.nav.returns': { ar: 'المرتجعات', en: 'Returns' },
  'bo.sub.returns': {
    ar: 'الطلبات اللي العملاء عايزين يرجّعوها، وقرارك في كل واحدة.',
    en: 'Orders customers want to send back, and your decision on each one.',
  },
  'bo.nav.products': { ar: 'المنتجات', en: 'Products' },
  'bo.sub.products': {
    ar: 'كل منتجات متجرك وحالة كل واحد فيها، والنشر بإيدك.',
    en: 'Every product in your shop with the state it is in, and publishing stays in your hands.',
  },
  'bo.nav.settings': { ar: 'الإعدادات', en: 'Settings' },
  'bo.sub.settings': {
    ar: 'بيانات متجرك، وأسعار الشحن، وشركات الشحن، وحساب التحصيل.',
    en: 'Your shop details, shipping rates, couriers and the payout account.',
  },
  'bo.nav.messages': { ar: 'الرسائل', en: 'Messages' },
  'bo.sub.messages': {
    ar: 'أسئلة العملاء عن منتجاتك، وردودك عليهم في مكان واحد.',
    en: 'Customer questions about your products, and your replies, in one place.',
  },
};
