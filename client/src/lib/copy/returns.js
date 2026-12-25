/**
 * The buyer's returns: asking for one, and following it until the money is
 * back. Same shape as the orders dictionary: both languages under one key.
 */
export const returns = {
  'ret.title': { ar: 'مرتجعاتي', en: 'My returns' },
  'ret.subtitle': {
    ar: 'اللي طلبت ترجّعه، وهو راجع فين.',
    en: 'What you asked to send back, and where it is now.',
  },
  'ret.backToOrders': { ar: 'طلباتي', en: 'My orders' },
  'ret.allReturns': { ar: 'كل المرتجعات', en: 'All returns' },
  'ret.retry': { ar: 'جرّب تاني', en: 'Try again' },
  'ret.loadFailed': {
    ar: 'مش قادرين نجيب المرتجعات دلوقتي.',
    en: 'We could not load your returns.',
  },

  'ret.status.requested': { ar: 'مستني قرار المتجر', en: 'Waiting for the shop' },
  'ret.status.approved': { ar: 'اتقبل', en: 'Approved' },
  'ret.status.rejected': { ar: 'اترفض', en: 'Refused' },
  'ret.status.escalated': { ar: 'مع الإدارة', en: 'With the platform' },
  'ret.status.refund_recorded': {
    ar: 'المبلغ اترد، مستني تأكيد',
    en: 'Refund recorded, being checked',
  },
  'ret.status.refunded': { ar: 'اترد', en: 'Refunded' },

  'ret.reason.changed_mind': { ar: 'غيرت رأيي', en: 'Changed my mind' },
  'ret.reason.defective': { ar: 'فيه عيب', en: 'It is faulty' },
  'ret.reason.wrong_item': { ar: 'وصلني صنف تاني', en: 'Wrong item arrived' },
  'ret.reason.not_as_described': { ar: 'مش زي الوصف', en: 'Not as described' },
  'ret.reasonHint.changed_mind': {
    ar: 'الشحن راجع على حسابك.',
    en: 'You pay the shipping back.',
  },
  'ret.reasonHint.defective': { ar: 'الشحن علينا.', en: 'We pay the shipping back.' },
  'ret.reasonHint.wrong_item': { ar: 'الشحن علينا.', en: 'We pay the shipping back.' },
  'ret.reasonHint.not_as_described': { ar: 'الشحن علينا.', en: 'We pay the shipping back.' },

  'ret.ask': { ar: 'اطلب مرتجع', en: 'Ask to return' },
  'ret.askTitle': { ar: 'اطلب ترجيع الطلب', en: 'Ask to send this back' },
  'ret.askIntro': {
    ar: 'اختار السبب، وقول لنا لو فيه حاجة محتاجة توضيح. المتجر هو اللي بيرد على الطلب.',
    en: 'Pick a reason and add anything the shop should know. The shop answers the request.',
  },
  'ret.askNote': { ar: 'توضيح (اختياري)', en: 'Anything to add (optional)' },
  'ret.askNotePlaceholder': {
    ar: 'مثال: العلبة مفتوحة والقطعة مكسورة',
    en: 'For example: the box was open and the piece is broken',
  },
  'ret.askSubmit': { ar: 'ابعت الطلب', en: 'Send the request' },
  'ret.askSending': { ar: 'بنبعت…', en: 'Sending…' },
  'ret.askCancel': { ar: 'إلغاء', en: 'Cancel' },
  'ret.askReasonRequired': { ar: 'اختار سبب الأول.', en: 'Pick a reason first.' },
  'ret.askDone': { ar: 'المرتجع اتبعت للمتجر.', en: 'The shop has your request.' },

  'ret.follow': { ar: 'تابع المرتجع', en: 'Follow the return' },
  'ret.windowOpen': { ar: 'تقدر تطلب لحد {date}', en: 'You can ask until {date}' },
  'ret.windowClosed': {
    ar: 'مدة الـ١٤ يوم للترجيع خلصت.',
    en: 'The fourteen-day return window has closed.',
  },
  'ret.notDelivered': {
    ar: 'الترجيع بيتفتح بعد ما الطلب يتسلّم.',
    en: 'A return opens once the parcel is delivered.',
  },
  'ret.noDate': {
    ar: 'مفيش تاريخ تسليم نسجّل منه المدة.',
    en: 'There is no delivery date to count from.',
  },

  'ret.shipBack.customer': { ar: 'الشحن راجع على حسابك', en: 'You pay the shipping back' },
  'ret.shipBack.seller': { ar: 'الشحن على المتجر', en: 'The shop pays the shipping back' },

  'ret.trailTitle': { ar: 'المرتجع فين', en: 'Where the return is' },
  'ret.role.customer': { ar: 'أنت', en: 'You' },
  'ret.role.seller': { ar: 'المتجر', en: 'The shop' },
  'ret.role.admin': { ar: 'الإدارة', en: 'The platform' },

  'ret.note': { ar: 'توضيحك', en: 'Your note' },
  'ret.shopNote': { ar: 'رد المتجر', en: 'The shop’s answer' },

  'ret.escalate': { ar: 'اشتكي للإدارة', en: 'Appeal to the platform' },
  'ret.escalateHint': {
    ar: 'المتجر رفض الطلب. لو شايف إن الرفض مش صح، ارفع الطلب للإدارة وهي اللي تقرر.',
    en: 'The shop refused. If you think that is wrong, the platform decides the appeal.',
  },
  'ret.escalateNote': { ar: 'سبب الشكوى (اختياري)', en: 'Why you are appealing (optional)' },
  'ret.escalateSubmit': { ar: 'ارفع للإدارة', en: 'Send the appeal' },
  'ret.escalating': { ar: 'بنرفع…', en: 'Sending…' },

  'ret.refundTitle': { ar: 'الفلوس', en: 'The money' },
  'ret.refundAmount': { ar: 'المبلغ', en: 'Amount' },
  'ret.refundMethod.cash': { ar: 'كاش', en: 'Cash' },
  'ret.refundMethod.wallet': { ar: 'محفظة إلكترونية', en: 'Wallet' },
  'ret.refundRecorded': {
    ar: 'المتجر سجّل إنه ردّ المبلغ، والإدارة بتتأكد منه قبل ما يتحسب.',
    en: 'The shop says it handed the money back; the platform checks it before it counts.',
  },
  'ret.refundVerified': { ar: 'المبلغ رجع لك.', en: 'The money is back with you.' },

  'ret.alreadyOpen': {
    ar: 'فيه مرتجع مفتوح على الطلب ده بالفعل.',
    en: 'This order already has a return open.',
  },
  'ret.askFailed': {
    ar: 'الطلب ما اتبعتش. جرّب تاني.',
    en: 'The request did not go through. Try again.',
  },
  'ret.escalateFailed': {
    ar: 'الشكوى ما اترفعتش. جرّب تاني.',
    en: 'The appeal did not go through. Try again.',
  },
  'ret.requestedAt': { ar: 'اتطلب في {when}', en: 'Asked on {when}' },
  'ret.order': { ar: 'الطلب {number}', en: 'Order {number}' },

  'ret.emptyTitle': { ar: 'مفيش مرتجعات', en: 'No returns' },
  'ret.emptyBody': {
    ar: 'لو وصلك طلب وعايز ترجّعه، افتح الطلب واضغط «اطلب مرتجع» قبل ما تعدّي ١٤ يوم من التسليم.',
    en: 'If something arrived and you want to send it back, open the order and ask within fourteen days of delivery.',
  },
  'ret.notFoundTitle': { ar: 'المرتجع مش موجود', en: 'That return is not here' },
  'ret.notFoundBody': {
    ar: 'يمكن الرابط قديم، أو المرتجع بتاع حساب تاني.',
    en: 'The link may be old, or the return belongs to another account.',
  },
  'ret.signInTitle': { ar: 'المرتجعات محتاجة تسجيل دخول', en: 'Returns need you to sign in' },
  'ret.signInBody': {
    ar: 'سجّل دخولك عشان تطلب ترجيع وتتابعه لحد ما الفلوس ترجع.',
    en: 'Sign in to ask for a return and follow it until the money is back.',
  },
  'ret.signIn': { ar: 'تسجيل الدخول', en: 'Sign in' },
};
