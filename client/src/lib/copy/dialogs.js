/**
 * The dialogs that open over the page: the brand guide, the feedback box and
 * the notification bell.
 */
export const dialogs = {
  'brand.title': { ar: 'هوية {brand}', en: 'The {brand} identity' },
  'brand.close': { ar: 'إغلاق', en: 'Close' },
  'brand.ink': { ar: 'حبر — الأسطح الداكنة', en: 'Ink, the dark surfaces' },
  'brand.ink2': { ar: 'حبر ٢ — السطح الثانوي', en: 'Ink 2, the secondary surface' },
  'brand.gold': { ar: 'ذهبي — التوقيع والأزرار', en: 'Gold, the signature and the buttons' },
  'brand.link': { ar: 'أخضر — الروابط على الورق فقط', en: 'Green, links on paper only' },
  'brand.paper': { ar: 'ورق — خلفية الصفحة', en: 'Paper, the page background' },
  'brand.logoTitle': { ar: 'الشعار', en: 'The mark' },
  'brand.logoBody': {
    ar: 'العلامة هي حرف الدال مرسومة بخط واحد متصل بالذهبي، وفتحتها تُقرأ كمدخل متجر. حرف لا أيقونة، ولا قوس ابتسامة في الهوية كلها.',
    en: 'The mark is the letter dal drawn in one unbroken gold stroke, and its opening reads as a shop doorway. A letter, not an icon, and no smiling arc anywhere in the identity.',
  },
  'brand.colorsTitle': { ar: 'الألوان', en: 'Colours' },
  'brand.colorsBody': {
    ar: 'الذهبي يحمل نصاً بلون الحبر دائماً (تباين ٨٫٢:١). الأخضر الخام (٢٫٣:١ على الحبر) لا يُستخدم كنص على سطح داكن أبداً؛ في الوضع الداكن يُشتق منه لون أفتح بنفس الدرجة، ويظل الأخضر الخام كما هو في الهوية. الوضعان مشتقّان من نفس الخمسة، وكل القيم معرّفة في كتلة واحدة أعلى الملف.',
    en: 'Gold always carries ink-coloured text (contrast 8.2:1). Raw green (2.3:1 on ink) is never used as text on a dark surface; in the dark theme a lighter shade of the same hue is derived from it, and the raw green stays as it is in the identity. Both themes come from the same five, and every value is defined in one block at the top of the file.',
  },
  'brand.typeTitle': { ar: 'الخطوط', en: 'Type' },
  'brand.typeHead': { ar: 'Cairo 800 — العناوين', en: 'Cairo 800, headings' },
  'brand.typeBody': {
    ar: 'Cairo 400 / 600 — النصوص وأسماء المنتجات',
    en: 'Cairo 400 / 600, body and product names',
  },
  'brand.typeLatin': {
    ar: 'Archivo — الأرقام اللاتينية والكلمات الإنجليزية',
    en: 'Archivo, Latin numerals and English words',
  },
  'brand.motionTitle': { ar: 'الحركة', en: 'Motion' },
  'brand.motionBody': {
    ar: 'ظهور متدرّج عند التمرير، تكبير بطيء للصور عند التحويم، نبضة على عدّاد العربة عند الإضافة. كل الحركة تُلغى تلقائياً عند تفعيل «تقليل الحركة».',
    en: 'A staggered reveal on scroll, a slow zoom on images on hover, a pulse on the cart count when something is added. All of it is switched off automatically when reduce motion is on.',
  },

  'feedback.type.suggestion': { ar: 'اقتراح', en: 'Suggestion' },
  'feedback.type.complaint': { ar: 'شكوى', en: 'Complaint' },
  'feedback.type.bug': { ar: 'مشكلة في الموقع', en: 'Something broken on the site' },
  'feedback.type.other': { ar: 'حاجة تانية', en: 'Something else' },
  'feedback.err.details': {
    ar: 'راجع البيانات وجرّب تاني.',
    en: 'Check the details and try again.',
  },
  'feedback.err.send': {
    ar: 'ما قدرناش نبعت الرسالة، جرّب تاني.',
    en: 'We could not send the message. Try again.',
  },
  'feedback.title': { ar: 'رأيك في دكان', en: 'What you think of Dokkan' },
  'feedback.close': { ar: 'إغلاق', en: 'Close' },
  'feedback.thanksTitle': { ar: 'وصلتنا، شكرًا.', en: 'We have it, thank you.' },
  'feedback.thanksBody': {
    ar: 'بنقرا كل رسالة، واللي بيحتاج رد هنرد عليه على الإيميل.',
    en: 'We read every message, and anything that needs an answer we answer by email.',
  },
  'feedback.ok': { ar: 'تمام', en: 'Done' },
  'feedback.intro': {
    ar: 'اقتراح، شكوى، أو حاجة مش شغالة؟ اكتبها هنا وهتوصل لفريق دكان مباشرة.',
    en: 'A suggestion, a complaint, or something not working? Write it here and it reaches the Dokkan team directly.',
  },
  'feedback.typeLegend': { ar: 'نوع الرسالة', en: 'Type of message' },
  'feedback.messageLabel': { ar: 'رسالتك', en: 'Your message' },
  'feedback.messagePlaceholder': {
    ar: 'اكتب التفاصيل اللي تساعدنا نفهم ونصلّح.',
    en: 'Write the details that help us understand and fix it.',
  },
  'feedback.emailLabel': {
    ar: 'إيميلك (لو حابب نرد)',
    en: 'Your email (if you would like a reply)',
  },
  'feedback.emailNote': {
    ar: 'هنرد على إيميل حسابك لو محتاجين نتواصل.',
    en: 'We reply to your account email if we need to get in touch.',
  },
  'feedback.cancel': { ar: 'إلغاء', en: 'Cancel' },
  'feedback.sending': { ar: 'بنبعت…', en: 'Sending…' },
  'feedback.send': { ar: 'ابعت الرسالة', en: 'Send the message' },

  'notify.err.load': { ar: 'ما قدرناش نجيب الإشعارات.', en: 'We could not get the notifications.' },
  'notify.ariaUnread': { ar: 'الإشعارات، {count} غير مقروء', en: 'Notifications, {count} unread' },
  'notify.ariaAll': { ar: 'الإشعارات', en: 'Notifications' },
  'notify.moreThanNine': { ar: '٩+', en: '9+' },
  'notify.title': { ar: 'الإشعارات', en: 'Notifications' },
  'notify.markAll': { ar: 'علّم الكل كمقروء', en: 'Mark all as read' },
  'notify.loading': { ar: 'بنجيب الإشعارات…', en: 'Getting the notifications…' },
  'notify.empty': {
    ar: 'مفيش إشعارات لسه. أول ما طلبك يتحرك هتلاقيه هنا.',
    en: 'No notifications yet. As soon as your order moves, you will find it here.',
  },
  'notify.allOrders': { ar: 'كل طلباتي', en: 'All my orders' },

  'shell.pageLoading': { ar: 'بنجهّز الصفحة…', en: 'Getting the page ready…' },
  'confirm.cancel': { ar: 'لا، سيبه', en: 'No, leave it' },
  'confirm.lostHeading': { ar: 'اللي هيضيع', en: 'What you lose' },
  'confirm.typeToConfirm': { ar: 'اكتب {word} للتأكيد', en: 'Type {word} to confirm' },
  'confirm.window': {
    ar: 'تقدر تلغي خلال {count} ثانية',
    en: 'You can cancel within {count} seconds',
    enOne: 'You can cancel within {count} second',
  },
  'confirm.expired': { ar: 'الوقت خلص، تقدر تكمّل.', en: 'Time is up, you can carry on.' },
};
