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
  'bo.panel.logoutBody': {
    ar: 'هتخرج من لوحة التحكم وترجع للمتجر كزائر.',
    en: 'You will leave the panel and go back to the shop as a visitor.',
  },
  'bo.panel.logoutConfirm': { ar: 'تسجيل الخروج', en: 'Sign out' },
  'bo.panel.sellerTitle': { ar: 'لوحة بائع دكان', en: 'Dokkan seller panel' },
  'bo.panel.sellerRole': { ar: 'بائع', en: 'Seller' },
  'bo.rail.seller': { ar: 'أقسام لوحة البائع', en: 'Seller panel sections' },
  'bo.skip.top': { ar: 'فوق', en: 'Top of the page' },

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

  /* Counted lines. The Arabic is the shop's own plural set, the English keeps a
     single form beside it, so a count of one never reads "1 orders". */
  'bo.count.orders': {
    ar: { one: 'طلب واحد', two: 'طلبين', few: 'طلبات', many: 'طلب' },
    en: '{count} orders',
    enOne: '{count} order',
  },
  'bo.count.waitingMove': {
    ar: {
      one: 'طلب واحد محتاج حركة',
      two: 'طلبين محتاجين حركة',
      few: 'طلبات محتاجين حركة',
      many: 'طلب محتاج حركة',
    },
    en: '{count} orders are waiting on you',
    enOne: '{count} order is waiting on you',
  },
  'bo.count.published': {
    ar: {
      one: 'منتج منشور واحد',
      two: 'منتجين منشورين',
      few: 'منتجات منشورة',
      many: 'منتج منشور',
    },
    en: '{count} published products',
    enOne: '{count} published product',
  },
  'bo.count.outOfStock': {
    ar: {
      one: 'منتج خلص مخزونه',
      two: 'منتجين خلص مخزونهم',
      few: 'منتجات خلص مخزونها',
      many: 'منتج خلص مخزونه',
    },
    en: '{count} out of stock',
    enOne: '{count} out of stock',
  },
  'bo.count.almostOut': {
    ar: { one: 'واحد قرب يخلص', two: 'اتنين قربوا يخلصوا', few: 'قربوا يخلصوا', many: 'واحد قرب يخلص' },
    en: '{count} about to run out',
    enOne: '{count} about to run out',
  },
  'bo.count.outShort': {
    ar: { one: 'منتج خلص', two: 'منتجين خلصوا', few: 'منتجات خلصت', many: 'منتج خلص' },
    en: '{count} out of stock',
    enOne: '{count} out of stock',
  },

  /* The dashboard's cards. */
  'bo.dash.ordersWhere': { ar: 'الطلبات فين دلوقتي', en: 'Where the orders are standing' },
  'bo.dash.ordersMove': {
    ar: '{waiting} من {total}',
    en: '{waiting}, out of {total}',
  },
  'bo.dash.ordersNone': { ar: 'مفيش طلبات مسجلة لسه', en: 'No orders recorded yet' },
  'bo.dash.ordersEmpty': { ar: 'لسه مفيش طلبات', en: 'No orders yet' },
  'bo.dash.ordersEmptyHint': {
    ar: 'أول ما حد يشتري من متجرك، الطلبات هتظهر هنا بحالتها.',
    en: 'The moment someone buys from your shop, the orders show up here with their status.',
  },
  'bo.dash.offFlow': {
    ar: 'برّا المسار: {cancelled} اتلغى، {failed} التوصيل فشل، {returned} رجع.',
    en: 'Off the track: {cancelled} cancelled, {failed} delivery failed, {returned} returned.',
  },
  'bo.dash.recent': { ar: 'آخر الطلبات', en: 'Latest orders' },
  'bo.dash.recentHint': { ar: 'أحدث الطلبات في متجرك', en: 'The newest orders in your shop' },
  'bo.dash.recentEmpty': { ar: 'مفيش طلبات لسه', en: 'No orders yet' },
  'bo.dash.recentEmptyHint': {
    ar: 'أول طلب يتم في متجرك هيظهر هنا بكل تفاصيله.',
    en: 'The first order in your shop shows up here with all its details.',
  },
  'bo.dash.customer': { ar: 'عميل', en: 'Customer' },
  'bo.dash.pieces': { ar: '{count} قطعة', en: '{count} pcs', enOne: '{count} pc' },
  'bo.dash.topProducts': { ar: 'أكتر منتجات بتبيع', en: 'Best selling products' },
  'bo.dash.topHint': {
    ar: 'بترتيب الكمية في آخر {days} يوم',
    en: 'By units sold over the last {days} days',
  },
  'bo.dash.topEmpty': { ar: 'مفيش مبيعات لسه', en: 'No sales yet' },
  'bo.dash.topEmptyHint': {
    ar: 'أول طلب يتم، المنتجات اللي فيه هتظهر هنا.',
    en: 'On the first order, the products in it show up here.',
  },
  'bo.dash.stock': { ar: 'المخزون', en: 'Stock' },
  'bo.dash.stockOutOf': {
    ar: '{out} من {published}',
    en: '{out}, out of {published}',
  },
  'bo.dash.stockLow': {
    ar: '{published}، و{almost}',
    en: '{published}, and {almost}',
  },
  'bo.dash.stockAllGood': {
    ar: '{published}، وكلهم ليهم مخزون',
    en: '{published}, all of them in stock',
  },
  'bo.dash.stockEmpty': {
    ar: 'كل المنتجات المنشورة ليها مخزون',
    en: 'Every published product has stock',
  },
  'bo.dash.stockEmptyHint': {
    ar: 'مفيش منتج باقي فيه {three} قطع أو أقل.',
    en: 'No product is down to {three} pieces or fewer.',
  },
  'bo.dash.stockLeft': { ar: 'باقي {count}', en: '{count} left' },

  /* Money, from the books. */
  'bo.money.title': { ar: 'الفلوس', en: 'Money' },
  'bo.money.hint': {
    ar: 'من الدفتر نفسه، مش محسوبة تاني على الشاشة',
    en: 'Straight from the books, not recalculated on this screen',
  },
  'bo.money.owed': { ar: 'مستحق ليك عند شركة الشحن', en: 'Owed to you by the courier' },
  'bo.count.collected': {
    ar: { one: 'طلب واحد اتحصّل', two: 'طلبين اتحصلوا', few: 'طلبات اتحصلوا', many: 'طلب اتحصّل' },
    en: '{count} orders collected',
    enOne: '{count} order collected',
  },
  'bo.money.owedNone': { ar: 'مفيش كاش متحصّل لسه', en: 'No cash collected yet' },
  'bo.money.disputed': { ar: 'متنازع عليه', en: 'In dispute' },
  'bo.count.onHold': {
    ar: { one: 'طلب واحد موقوف', two: 'طلبين موقوفين', few: 'طلبات موقوفة', many: 'طلب موقوف' },
    en: '{count} orders on hold',
    enOne: '{count} order on hold',
  },
  'bo.money.disputedNone': { ar: 'مفيش خلاف على أي تحويل', en: 'No transfer is in dispute' },
  'bo.money.commission': { ar: 'عمولة مستحقة للمنصة', en: 'Commission owed to the platform' },
  'bo.money.commissionHint': { ar: 'مديونية عليك، من الدفتر', en: 'A debt you owe, from the books' },
  'bo.money.last': { ar: 'آخر تحويل', en: 'Last transfer' },
  'bo.money.lastLine': { ar: '{time} — {state}', en: '{time}, {state}' },
  'bo.money.matched': { ar: 'اتطابق', en: 'matched' },
  'bo.money.awaitingMatch': { ar: 'مستني مطابقة', en: 'awaiting a match' },
  'bo.money.noTransfer': { ar: 'مفيش تحويل مسجّل لسه', en: 'No transfer recorded yet' },

  /* The strip of what is waiting on the seller. */
  'bo.attention.aria': { ar: 'مستني قرارك', en: 'Waiting on you' },
  'bo.attention.none': {
    ar: 'مفيش حاجة مستنية قرارك دلوقتي. السوق ماشي، والفلوس متطابقة.',
    en: 'Nothing is waiting on you right now. The market is moving and the money matches.',
  },
  'bo.count.toConfirm': {
    ar: {
      one: 'طلب مستني تأكيدك',
      two: 'طلبين مستنيين تأكيدك',
      few: 'طلبات مستنيين تأكيدك',
      many: 'طلب مستني تأكيدك',
    },
    en: '{count} orders waiting for your confirmation',
    enOne: '{count} order waiting for your confirmation',
  },
  'bo.att.confirmDetail': {
    ar: 'اقبله أو ارفضه، والعميل مستني',
    en: 'Accept it or refuse it, the customer is waiting',
  },
  'bo.count.toShip': {
    ar: { one: 'طلب جاهز للشحن', two: 'طلبين جاهزين للشحن', few: 'طلبات جاهزة للشحن', many: 'طلب جاهز للشحن' },
    en: '{count} orders ready to ship',
    enOne: '{count} order ready to ship',
  },
  'bo.att.shipDetail': {
    ar: 'اختار شركة الشحن وسجّل رقم التتبع',
    en: 'Pick the courier and record the tracking number',
  },
  'bo.count.returnDecision': {
    ar: {
      one: 'استرجاع مستني قرارك',
      two: 'استرجاعين مستنيين قرارك',
      few: 'استرجاعات مستنية قرارك',
      many: 'استرجاع مستني قرارك',
    },
    en: '{count} returns waiting for your decision',
    enOne: '{count} return waiting for your decision',
  },
  'bo.att.returnDetail': {
    ar: 'العميل طلبه ومستني رد',
    en: 'The customer asked and is waiting for an answer',
  },
  'bo.att.disputed': { ar: 'مبلغ متنازع عليه', en: 'A disputed amount' },
  'bo.att.disputedDetail': { ar: 'مع الإدارة، محتاج مراجعة', en: 'With the admin, needs a review' },
  'bo.count.publishedOut': {
    ar: {
      one: 'منتج منشور وخلص مخزونه',
      two: 'منتجين منشورين وخلص مخزونهم',
      few: 'منتجات منشورة وخلص مخزونها',
      many: 'منتج منشور وخلص مخزونه',
    },
    en: '{count} published products are out of stock',
    enOne: '{count} published product is out of stock',
  },
  'bo.att.stockDetail': { ar: 'بيظهر للعميل ومش بيتشترى', en: 'It shows to the customer and cannot be bought' },

  /* The dashboard's controls and its numbers. */
  'bo.range.aria': { ar: 'المدة اللي الشاشة بتحسبها', en: 'The period this screen counts' },
  'bo.range.days': {
    ar: { one: 'يوم واحد', two: 'يومين', few: 'أيام', many: 'يوم' },
    en: '{count} days',
    enOne: '{count} day',
  },
  'bo.updated': { ar: 'آخر تحديث {time}', en: 'Updated {time}' },
  'bo.refresh': { ar: 'تحديث الأرقام', en: 'Refresh the numbers' },
  'bo.dash.error': { ar: 'الأرقام مش راضية تيجي', en: 'The numbers will not come through' },
  'bo.dash.errorBody': {
    ar: 'الشاشة دي بتقرا من متجرك، ولو المتجر لسه مستني موافقة الإدارة مش هيكون فيه حاجة تتقرا. جرّب تاني، ولو المشكلة فضلت كلّم الإدارة.',
    en: 'This screen reads from your shop. A shop still waiting for the admin to approve it has nothing to read yet. Try again, and if it keeps failing, contact the admin.',
  },
  'bo.dash.retry': { ar: 'جرّب تاني', en: 'Try again' },
  'bo.kpi.today': { ar: 'طلبات النهارده', en: 'Orders today' },
  'bo.kpi.todayUnit': { ar: 'طلب', en: 'orders' },
  'bo.kpi.yesterday': { ar: 'امبارح {count} طلب', en: 'Yesterday {count} orders' },
  'bo.kpi.sales': { ar: 'مبيعات آخر {days} يوم', en: 'Sales over the last {days} days' },
  'bo.kpi.fromOrders': { ar: 'من {count} طلب', en: 'From {count} orders' },
  'bo.kpi.collected': { ar: 'كاش اتحصّل', en: 'Cash collected' },
  'bo.kpi.collectedHint': { ar: '{count} طلب اتحصّل', en: '{count} orders collected' },
  'bo.kpi.commission': { ar: 'عمولة مستحقة للمنصة', en: 'Commission owed to the platform' },
  'bo.kpi.commissionHint': { ar: 'مديونية عليك، من الدفتر', en: 'A debt you owe, from the books' },

  'bo.count.ordersShort': {
    ar: { one: 'طلب واحد', two: 'طلبين', few: 'طلبات', many: 'طلب' },
    en: '{count} orders',
    enOne: '{count} order',
  },
  'bo.trend.title': { ar: 'الحركة يوم بيوم', en: 'Movement, day by day' },
  'bo.trend.hint': {
    ar: 'آخر {days} يوم، الأحدث على اليمين',
    en: 'The last {days} days, newest on the right',
  },
  'bo.trend.metricAria': { ar: 'إيه اللي الرسمة بتعرضه', en: 'What the chart shows' },
  'bo.trend.value': { ar: 'القيمة', en: 'Value' },
  'bo.trend.orders': { ar: 'الطلبات', en: 'Orders' },
  'bo.trend.busiest': { ar: 'أحسن يوم: {day} بـ {value}', en: 'Best day: {day} at {value}' },
  'bo.trend.empty': { ar: 'مفيش حركة في الفترة دي', en: 'No movement in this period' },
  'bo.trend.summary': {
    ar: 'حركة آخر {days} يوم: الإجمالي {total}',
    en: 'Movement over the last {days} days: {total} in total',
  },

  /* One order, and the list of them. */
  'bo.listSep': { ar: '، ', en: ', ' },
  'bo.addr.building': { ar: 'عمارة {n}', en: 'Building {n}' },
  'bo.addr.floor': { ar: 'دور {n}', en: 'Floor {n}' },
  'bo.addr.apartment': { ar: 'شقة {n}', en: 'Flat {n}' },
  'bo.actor.seller': { ar: 'البائع', en: 'Seller' },
  'bo.actor.admin': { ar: 'الإدارة', en: 'Admin' },
  'bo.actor.customer': { ar: 'العميل', en: 'Customer' },
  'bo.actor.system': { ar: 'النظام', en: 'System' },
  'bo.move.accept': { ar: 'اقبل الطلب', en: 'Accept the order' },
  'bo.move.cancel': { ar: 'إلغاء الطلب', en: 'Cancel the order' },
  'bo.move.start': { ar: 'ابدأ التجهيز', en: 'Start preparing' },
  'bo.move.ship': { ar: 'سجّل الشحن', en: 'Record the shipping' },
  'bo.move.delivered': { ar: 'اتسلّم والكاش اتحصّل', en: 'Delivered and cash collected' },
  'bo.move.failed': { ar: 'التوصيل فشل', en: 'Delivery failed' },
  'bo.order.moveFailed': {
    ar: 'مش عارفين ننفّذ الحركة دي دلوقتي.',
    en: 'We could not carry that out right now.',
  },
  'bo.order.working': { ar: 'بننفّذ…', en: 'Working…' },
  'bo.order.reason': { ar: 'السبب (اختياري، بيتسجل مع الحركة)', en: 'Reason (optional, saved with the move)' },
  'bo.order.courier': { ar: 'شركة الشحن', en: 'Courier' },
  'bo.order.tracking': { ar: 'رقم التتبع', en: 'Tracking number' },
  'bo.order.collectedHint': {
    ar: 'المبلغ اللي اتحصّل من العميل، بالجنيه (الإجمالي {total})',
    en: 'What was collected from the customer, in pounds (total {total})',
  },
  'bo.order.confirm': { ar: 'تأكيد', en: 'Confirm' },
  'bo.order.cancelButton': { ar: 'إلغاء', en: 'Cancel' },
  'bo.order.chatFailed': {
    ar: 'مش قادرين نفتح المحادثة دلوقتي',
    en: 'We cannot open the conversation right now',
  },
  'bo.order.titleNumber': { ar: 'طلب {number}', en: 'Order {number}' },
  'bo.order.title': { ar: 'تفاصيل الطلب', en: 'Order details' },
  'bo.order.subtitle': {
    ar: 'كل حاجة عن الطلب: العميل، والحساب، والخطوة اللي بعدها.',
    en: 'Everything about the order: the customer, the totals, and the next step.',
  },
  'bo.order.all': { ar: 'كل الطلبات', en: 'All orders' },
  'bo.order.loadFailed': { ar: 'الطلب مش راضي ييجي', en: 'The order will not load' },
  'bo.order.loadFailedHint': {
    ar: 'جرّب ترجع للطلبات وتفتحه تاني.',
    en: 'Go back to the orders and open it again.',
  },
  'bo.order.placedAt': { ar: 'اتعمل {when}', en: 'Placed {when}' },
  'bo.order.customer': { ar: 'العميل', en: 'Customer' },
  'bo.order.message': { ar: 'كلّم العميل', en: 'Message the customer' },
  'bo.order.totals': { ar: 'الحساب', en: 'Totals' },
  'bo.order.items': { ar: 'المنتجات', en: 'Products' },
  'bo.order.shipping': { ar: 'الشحن', en: 'Shipping' },
  'bo.order.total': { ar: 'الإجمالي', en: 'Total' },
  'bo.order.commission': { ar: 'عمولة المنصة ({pct}%)', en: 'Platform commission ({pct}%)' },
  'bo.order.next': { ar: 'الخطوة اللي بعدها', en: 'The next step' },
  'bo.order.nothingToDo': {
    ar: 'مفيش حركة مطلوبة منك على الطلب ده.',
    en: 'Nothing is required from you on this order.',
  },
  'bo.order.history': { ar: 'اللي حصل في الطلب', en: 'What happened on the order' },
  'bo.order.historyHint': { ar: 'بالترتيب، من أول لحظة', en: 'In order, from the first moment' },
  'bo.order.placed': { ar: 'العميل عمل الطلب', en: 'The customer placed the order' },
  'bo.filter.all': { ar: 'الكل', en: 'All' },
  'bo.orders.refresh': { ar: 'تحديث', en: 'Refresh' },
  'bo.orders.loadFailed': { ar: 'الطلبات مش راضية تيجي', en: 'The orders will not load' },
  'bo.orders.loadFailedHint': {
    ar: 'جرّب تحديث الصفحة. لو المشكلة فضلت، الإدارة تقدر تشوفها من عندها.',
    en: 'Try refreshing the page. If it keeps failing, the admin can look from their side.',
  },
  'bo.orders.title': { ar: 'طلبات متجرك', en: 'Your shop orders' },
  'bo.orders.countFiltered': { ar: '{count} في الحالة دي', en: '{count} in this status' },
  'bo.orders.empty': { ar: 'مفيش طلبات هنا', en: 'No orders here' },
  'bo.orders.emptyHint': {
    ar: 'لو الفلتر ضيّق، جرّب الكل. أول طلب يتم في متجرك هيظهر هنا.',
    en: 'If the filter is tight, try All. The first order in your shop shows up here.',
  },

  /* The seller's settings: the shop, its shipping, its couriers, its payout. */
  'bo.set.loadFailed': { ar: 'مش عارفين نجيب بيانات المتجر دلوقتي.', en: 'We cannot load the shop details right now.' },
  'bo.set.saveFailed': { ar: 'الحفظ مامشيش، جرّب تاني.', en: 'That did not save, try again.' },
  'bo.set.detailsSaved': { ar: 'بيانات المتجر اتحدثت.', en: 'The shop details are updated.' },
  'bo.set.shippingSaved': { ar: 'أسعار الشحن اتحدثت.', en: 'The shipping rates are updated.' },
  'bo.set.accountRequired': { ar: 'اكتب رقم الحساب اللي الفلوس تتحول عليه.', en: 'Enter the account the money should go to.' },
  'bo.set.payoutSaved': { ar: 'حساب التحصيل اتحدث.', en: 'The payout account is updated.' },
  'bo.set.companiesSaved': { ar: 'شركات الشحن اتحدثت.', en: 'The couriers are updated.' },
  'bo.set.intro': {
    ar: 'اللي بتحفظه هنا بيظهر للعميل على طول: الاسم في المتجر، والشحن في صفحة الدفع.',
    en: 'What you save here shows to the customer straight away: the name in the shop, the shipping at checkout.',
  },
  'bo.set.loading': { ar: 'بنحمّل إعدادات المتجر…', en: 'Loading the shop settings…' },
  'bo.set.details': { ar: 'بيانات المتجر', en: 'Shop details' },
  'bo.set.detailsHint': {
    ar: 'الاسم اللي العميل بيشوفه في المتجر، والوصف اللي بيقرا تحت اسمك.',
    en: 'The name the customer sees in the shop, and the description they read under it.',
  },
  'bo.set.saving': { ar: 'بنحفظ…', en: 'Saving…' },
  'bo.set.saveDetails': { ar: 'احفظ البيانات', en: 'Save the details' },
  'bo.set.storeName': { ar: 'اسم المتجر', en: 'Shop name' },
  'bo.set.storeDescription': { ar: 'وصف المتجر', en: 'Shop description' },
  'bo.set.chars': { ar: '{n} من ١٠٠٠ حرف', en: '{n} of 1000 characters' },
  'bo.set.storeNumber': { ar: 'رقم المتجر', en: 'Shop number' },
  'bo.set.storeState': { ar: 'المتجر {state}', en: 'The shop {state}' },
  'bo.set.state.active': { ar: 'شغال وظاهر للعملاء', en: 'is live and visible to customers' },
  'bo.set.state.off': { ar: 'موقوف ومش ظاهر', en: 'is paused and hidden' },
  'bo.set.state.pending': { ar: 'لسه محتاج تفعيل', en: 'still needs activating' },
  'bo.set.shipping': { ar: 'الشحن', en: 'Shipping' },
  'bo.set.shippingHint': {
    ar: 'السعر لكل محافظة بالجنيه، والمدة اللي بتوعد بيها العميل، وشركتك الافتراضية.',
    en: 'The price per governorate in pounds, the time you promise the customer, and your default courier.',
  },
  'bo.set.saveShipping': { ar: 'احفظ الشحن', en: 'Save the shipping' },
  'bo.set.minDays': { ar: 'أقل مدة (أيام)', en: 'Shortest time (days)' },
  'bo.set.maxDays': { ar: 'أطول مدة (أيام)', en: 'Longest time (days)' },
  'bo.set.defaultCompany': { ar: 'شركة الشحن الافتراضية', en: 'Default courier' },
  'bo.set.noDefault': { ar: 'مفيش افتراضية', en: 'No default' },
  'bo.set.rateAria': { ar: 'سعر الشحن لمحافظة {name}', en: 'Shipping price for {name}' },
  'bo.currency': { ar: 'ج.م', en: 'EGP' },
  'bo.set.ratesNote': {
    ar: 'المحافظة اللي من غير سعر مش بتظهر للعميل في الدفع. لو سبتها فاضية، الطلبات منها مش هتوصلك.',
    en: 'A governorate with no price does not show to the customer at checkout. Left empty, its orders never reach you.',
  },
  'bo.set.companies': { ar: 'شركات الشحن', en: 'Couriers' },
  'bo.set.companiesHint': {
    ar: 'الأسماء اللي بتشحن بيها، ولها رابط تتبع بيتحط فيه رقم الشحنة مكان {tracking}.',
    en: 'The names you ship with, each with a tracking link where the shipment number goes in place of {tracking}.',
  },
  'bo.set.addCompany': { ar: 'زوّد شركة', en: 'Add a courier' },
  'bo.set.saveCompanies': { ar: 'احفظ الشركات', en: 'Save the couriers' },
  'bo.set.noCompanies': {
    ar: 'لسه مفيش شركات. من غيرها بتشحن بأي اسم، بس رابط التتبع مش هيبان للعميل.',
    en: 'No couriers yet. Without them you can ship under any name, but the tracking link never shows to the customer.',
  },
  'bo.set.companyName': { ar: 'اسم الشركة', en: 'Courier name' },
  'bo.set.companyNameAria': { ar: 'اسم الشركة {n}', en: 'Courier name {n}' },
  'bo.set.trackingAria': { ar: 'رابط التتبع {n}', en: 'Tracking link {n}' },
  'bo.set.removeAria': { ar: 'شيل الشركة {n}', en: 'Remove courier {n}' },
  'bo.set.payout': { ar: 'حساب التحصيل', en: 'Payout account' },
  'bo.set.payoutHint': {
    ar: 'الفلوس بتتحول على الحساب ده. تقدر تغيّره من هنا في أي وقت، والرقم الجديد هو اللي يتحوّل عليه من الطلب اللي بعده.',
    en: 'The money goes to this account. You can change it here at any time, and the new number takes the next order after it.',
  },
  'bo.set.savePayout': { ar: 'احفظ الحساب', en: 'Save the account' },
  'bo.set.accountType': { ar: 'نوع الحساب', en: 'Account type' },
  'bo.set.wallet': { ar: 'محفظة إلكترونية', en: 'Mobile wallet' },
  'bo.set.bank': { ar: 'حساب بنكي', en: 'Bank account' },
  'bo.set.holder': { ar: 'اسم صاحب الحساب', en: 'Account holder name' },
  'bo.set.accountNumber': { ar: 'رقم الحساب', en: 'Account number' },
  'bo.set.accountPlaceholder': { ar: 'رقم المحفظة أو الآيبان', en: 'The wallet number or IBAN' },
  'bo.set.currentNumber': {
    ar: 'المسجل حالياً {masked}. سيب الخانة فاضية لو مش عايز تغيّره.',
    en: 'Currently {masked}. Leave the field empty if you do not want to change it.',
  },
  'bo.set.noNumber': { ar: 'لسه مفيش رقم مسجل.', en: 'No number recorded yet.' },

  /* Returns: the customer's reason, where the return stands, and the decision. */
  'bo.ret.reason.changed_mind': { ar: 'غيّر رأيه', en: 'Changed their mind' },
  'bo.ret.reason.defective': { ar: 'فيه عيب', en: 'Faulty' },
  'bo.ret.reason.wrong_item': { ar: 'المنتج الغلط', en: 'Wrong item' },
  'bo.ret.reason.not_as_described': { ar: 'مش زي الوصف', en: 'Not as described' },
  'bo.ret.status.requested': { ar: 'مستني قرارك', en: 'Waiting for your decision' },
  'bo.ret.status.approved': { ar: 'اتوافق', en: 'Approved' },
  'bo.ret.status.rejected': { ar: 'اترفض', en: 'Refused' },
  'bo.ret.status.escalated': { ar: 'اتحوّل للإدارة', en: 'Sent to the admin' },
  'bo.ret.status.refund_recorded': { ar: 'المبلغ اتسجل', en: 'Refund recorded' },
  'bo.ret.status.refunded': { ar: 'اترجّع', en: 'Refunded' },
  'bo.ret.subtitle': {
    ar: 'الطلبات اللي العملاء عايزين يرجّعوها، وقرارك في كل واحدة. الفلوس بترجع من عندك وأنت اللي بتسجلها.',
    en: 'Orders customers want to send back, and your decision on each. The money goes back from your side, and you record it.',
  },
  'bo.ret.refresh': { ar: 'تحديث', en: 'Refresh' },
  'bo.ret.loadFailed': { ar: 'مش راضية تيجي', en: 'Will not load' },
  'bo.ret.loadFailedHint': { ar: 'جرّب تحديث تاني.', en: 'Try refreshing again.' },
  'bo.ret.title': { ar: 'المرتجعات', en: 'Returns' },
  'bo.ret.hint': {
    ar: 'قرارك في كل مرتجع، والفلوس بتتسجل بعد الموافقة',
    en: 'Your decision on each return, with the money recorded after approval',
  },
  'bo.ret.empty': { ar: 'مفيش مرتجعات', en: 'No returns' },
  'bo.ret.emptyHint': { ar: 'مفيش عميل طلب يرجّع حاجة من متجرك.', en: 'No customer has asked to send anything back from your shop.' },
  'bo.ret.itemTitle': { ar: 'مرتجع على طلب {number}', en: 'Return on order {number}' },
  'bo.ret.reason': { ar: 'السبب', en: 'Reason' },
  'bo.ret.reversePaid': { ar: 'الشحن الراجع على', en: 'Return shipping paid by' },
  'bo.ret.shop': { ar: 'المتجر', en: 'The shop' },
  'bo.ret.customer': { ar: 'العميل', en: 'The customer' },
  'bo.ret.orderTotal': { ar: 'إجمالي الطلب', en: 'Order total' },
  'bo.ret.refundRecorded': { ar: 'المبلغ المسجل {amount} · {method}', en: 'Recorded {amount} · {method}' },
  'bo.ret.cash': { ar: 'كاش', en: 'cash' },
  'bo.ret.wallet': { ar: 'محفظة', en: 'wallet' },
  'bo.ret.adminConfirmed': { ar: ' · اتأكدت منه الإدارة', en: ' · the admin confirmed it' },
  'bo.ret.adminPending': { ar: ' · مستني تأكيد الإدارة', en: ' · waiting for the admin to confirm' },
  'bo.ret.decisionPlaceholder': { ar: 'سبب القرار (اختياري)', en: 'Reason for the decision (optional)' },
  'bo.ret.approve': { ar: 'وافق على الإرجاع', en: 'Approve the return' },
  'bo.ret.refuse': { ar: 'ارفض', en: 'Refuse' },
  'bo.ret.cancel': { ar: 'إلغاء', en: 'Cancel' },
  'bo.ret.yourDecision': { ar: 'قرارك في المرتجع', en: 'Your decision on the return' },
  'bo.ret.amountPlaceholder': { ar: 'المبلغ بالجنيه', en: 'Amount in pounds' },
  'bo.ret.referencePlaceholder': { ar: 'مرجع التحويل (اختياري)', en: 'Transfer reference (optional)' },
  'bo.ret.record': { ar: 'سجّل المبلغ', en: 'Record the amount' },
  'bo.ret.recordRefund': { ar: 'سجّل المبلغ اللي رجع', en: 'Record what went back' },

  'bo.gate.sellersOnly': { ar: 'الصفحة دي للبائعين بس', en: 'This page is for sellers only' },
  'bo.gate.notSeller': {
    ar: 'الحساب اللي داخل بيه مش حساب بائع، فمفيش متجر هنا يخصه. التسوق شغال عادي من غيره.',
    en: 'The account you are signed in with is not a seller account, so there is no shop here for it. Shopping works as usual without one.',
  },
  'bo.gate.backToShop': { ar: 'رجوع للمتجر', en: 'Back to the shop' },
  'bo.gate.loadingSession': { ar: 'بنحمّل الجلسة…', en: 'Loading the session…' },
};
