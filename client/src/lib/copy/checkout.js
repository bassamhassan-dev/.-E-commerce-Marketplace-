/**
 * Checkout: the address, the contact number, the price before the buyer
 * confirms, and every way the server can refuse the order.
 */
export const checkout = {
  'checkout.coupon.invalid': { ar: 'الكود ده مش موجود', en: 'That code does not exist' },
  'checkout.coupon.inactive': {
    ar: 'الكود ده متوقف دلوقتي',
    en: 'That code is switched off right now',
  },
  'checkout.coupon.notStarted': { ar: 'الكود ده لسه ما بدأش', en: 'That code has not started yet' },
  'checkout.coupon.expired': { ar: 'الكود ده انتهت صلاحيته', en: 'That code has expired' },
  'checkout.coupon.minOrder': {
    ar: 'الطلب أقل من الحد الأدنى للكود ده',
    en: 'The order is below the minimum for that code',
  },
  'checkout.coupon.usedUp': { ar: 'الكود ده خلص عدد استخداماته', en: 'That code has been used up' },
  'checkout.coupon.userLimit': {
    ar: 'إنت استخدمت الكود ده قبل كده',
    en: 'You have used that code before',
  },
  'checkout.coupon.notForOrder': {
    ar: 'الكود ده مش شغال على الطلب ده',
    en: 'That code does not work on this order',
  },
  'checkout.err.cartEmpty': {
    ar: 'العربة فاضية. ارجع ضيف حاجة وابدأ من جديد.',
    en: 'The cart is empty. Go back, add something and start again.',
  },
  'checkout.err.outOfStock': {
    ar: 'حاجة في عربتك خلصت من المخزن قبل ما تأكد. راجع العربة.',
    en: 'Something in your cart ran out of stock before you confirmed. Check the cart.',
  },
  'checkout.err.unavailable': {
    ar: 'حاجة في عربتك بقت مش متاحة. راجع العربة.',
    en: 'Something in your cart is no longer available. Check the cart.',
  },
  'checkout.err.shipping': {
    ar: 'في متجر في عربتك مش بيشحن للمحافظة دي. جرّب محافظة تانية أو شيل منتجاته.',
    en: 'A shop in your cart does not ship to this governorate. Try another one, or remove its products.',
  },
  'checkout.err.validation': {
    ar: 'في حقل محتاج تصحيح. شوف البيانات وجرّب تاني.',
    en: 'One field needs fixing. Look at the details and try again.',
  },
  'checkout.err.network': {
    ar: 'مش قادرين نوصل بالسيرفر. جرّب تاني.',
    en: 'We cannot reach the server. Try again.',
  },
  'checkout.err.timeout': {
    ar: 'السيرفر اتأخر في الرد. جرّب تاني.',
    en: 'The server was slow to answer. Try again.',
  },
  'checkout.err.addressLimit': {
    ar: 'وصلت لحد العناوين المسموح بيه. اختار عنوان محفوظ بدل ما تضيف واحد.',
    en: 'You have reached the allowed number of addresses. Pick a saved one instead of adding another.',
  },
  'checkout.err.generic': { ar: 'حصلت مشكلة. جرّب تاني.', en: 'Something went wrong. Try again.' },
  'checkout.err.session': {
    ar: 'جلستك خلصت. سجّل دخولك تاني واللي في عربتك هيفضل زي ما هو.',
    en: 'Your session ended. Sign in again and your cart stays as it is.',
  },
  'checkout.err.addressGone': {
    ar: 'العنوان اللي اختارته مش موجود. اختار عنوان تاني.',
    en: 'The address you picked is not there any more. Pick another one.',
  },
  'checkout.err.tooMany': {
    ar: 'محاولات كتير في وقت قصير. استنى شوية وجرّب تاني.',
    en: 'Too many attempts in a short time. Wait a moment and try again.',
  },
  'checkout.err.keyReused': {
    ar: 'الطلب ده اتسجل قبل كده. بص في «طلباتي».',
    en: 'This order was already placed. Look in my orders.',
  },
  'checkout.err.notPlaced': {
    ar: 'الطلب ماتسجلش. جرّب تأكيد تاني، ومش هيتعمل مرتين.',
    en: 'The order was not placed. Confirm again; it will not be created twice.',
  },
  'checkout.err.unconfirmed': {
    ar: 'مش قادرين نتأكد إن الطلب اتسجل. بص في «طلباتي» قبل ما تجرّب تاني.',
    en: 'We could not confirm whether the order was placed. Check my orders before trying again.',
  },
  'checkout.checking': { ar: 'بنتأكد من الطلب…', en: 'Checking your order…' },
  'checkout.checkingNote': {
    ar: 'الرد اتأخر، وبنسأل السيرفر إذا الطلب اتسجل قبل ما نقولك حاجة.',
    en: 'The answer was slow, so we are asking the server whether the order went through before we tell you anything.',
  },
  'checkout.placed': {
    ar: 'طلبك اتسجل. هتشوف حالته في طلباتي.',
    en: 'Your order is placed. You will see its state in my orders.',
  },
  'checkout.preparing': { ar: 'بنجهّز صفحة الدفع…', en: 'Getting the checkout page ready…' },
  'checkout.emptyTitle': { ar: 'مفيش حاجة تتشترى', en: 'Nothing to buy' },
  'checkout.emptyBody': {
    ar: 'العربة فاضية، أو الطلب اللي لسه اتسجل شال اللي كان فيها.',
    en: 'The cart is empty, or the order just placed took out what was in it.',
  },
  'checkout.backToMarket': { ar: 'ارجع للسوق', en: 'Back to the shop' },
  'checkout.title': { ar: 'إتمام الشراء', en: 'Checkout' },
  'checkout.subtitle': {
    ar: 'العنوان الأول، وبعده السعر النهائي بالشحن لكل متجر، قبل ما تأكد الطلب.',
    en: 'The address first, then the final price with shipping for each shop, before you confirm the order.',
  },
  'checkout.addressTitle': { ar: 'عنوان التسليم', en: 'Delivery address' },
  'checkout.addressesLoading': { ar: 'بنجيب عناوينك…', en: 'Getting your addresses…' },
  'checkout.default': { ar: 'افتراضي', en: 'Default' },
  'checkout.buildingPart': { ar: '، عمارة {n}', en: ', building {n}' },
  'checkout.newAddress': { ar: 'عنوان جديد', en: 'New address' },
  'checkout.field.name': { ar: 'اسم المستلم', en: 'Recipient name' },
  'checkout.field.namePlaceholder': { ar: 'مين يستلم الطلب', en: 'Who receives the order' },
  'checkout.field.phone': { ar: 'موبايل العنوان', en: 'Address mobile' },
  'checkout.field.phoneHint': {
    ar: '010 أو 011 أو 012 أو 015 و٨ أرقام.',
    en: '010, 011, 012 or 015 and 8 digits.',
  },
  'checkout.field.governorate': { ar: 'المحافظة', en: 'Governorate' },
  'checkout.field.chooseGovernorate': { ar: 'اختار المحافظة', en: 'Pick the governorate' },
  'checkout.field.city': { ar: 'المدينة أو المركز', en: 'City or district' },
  'checkout.field.cityPlaceholder': { ar: 'مثال: سموحة', en: 'For example: Sidi Gaber' },
  'checkout.field.street': { ar: 'الشارع', en: 'Street' },
  'checkout.field.streetPlaceholder': {
    ar: 'اسم الشارع ورقم العمارة لو حابب',
    en: 'Street name and building number if you like',
  },
  'checkout.field.building': { ar: 'العمارة (اختياري)', en: 'Building (optional)' },
  'checkout.field.floor': { ar: 'الدور (اختياري)', en: 'Floor (optional)' },
  'checkout.field.apartment': { ar: 'الشقة (اختياري)', en: 'Flat (optional)' },
  'checkout.field.addressNotes': {
    ar: 'ملاحظات للعنوان (اختياري)',
    en: 'Notes for the address (optional)',
  },
  'checkout.saveAddress': {
    ar: 'احفظ العنوان ده للمرات الجاية',
    en: 'Save this address for next time',
  },
  'checkout.contactTitle': { ar: 'بيانات التواصل', en: 'Contact details' },
  'checkout.contactNote': {
    ar: 'الرقم ده اللي شركة الشحن بتكلم عليه. ممكن يختلف عن رقم العنوان.',
    en: 'This is the number the carrier calls. It can be different from the address number.',
  },
  'checkout.field.contactPhone': { ar: 'موبايل التواصل', en: 'Contact mobile' },
  'checkout.field.phoneInvalid': {
    ar: 'محتاجين موبايل مصري صحيح.',
    en: 'We need a correct Egyptian mobile.',
  },
  'checkout.field.orderNote': {
    ar: 'ملاحظة على الطلب (اختياري)',
    en: 'Note on the order (optional)',
  },
  'checkout.field.orderNotePlaceholder': {
    ar: 'أي حاجة تفيد المندوب',
    en: 'Anything that helps the courier',
  },
  'checkout.priceTitle': { ar: 'السعر قبل التأكيد', en: 'The price before you confirm' },
  'checkout.needAddress': {
    ar: 'اختار عنوان أو محافظة عشان نحسب الشحن.',
    en: 'Pick an address or a governorate so we can work out the shipping.',
  },
  'checkout.shippingLoading': {
    ar: 'بنحسب الشحن لكل متجر…',
    en: 'Working out the shipping for each shop…',
  },
  'checkout.storeFallback': { ar: 'متجر', en: 'shop' },
  'checkout.itemFallback': { ar: 'منتج', en: 'Product' },
  'checkout.shipping': { ar: 'الشحن', en: 'Shipping' },
  'checkout.window': { ar: 'المدة', en: 'Time' },
  'checkout.blockedLines': {
    ar: 'السطور دي مش قابلة للشراء دلوقتي:',
    en: 'These lines cannot be bought right now:',
  },
  'checkout.couponLabel': { ar: 'كود الخصم', en: 'Discount code' },
  'checkout.couponRemove': { ar: 'شيل الكود', en: 'Remove the code' },
  'checkout.couponChecking': { ar: 'بنراجع…', en: 'Checking…' },
  'checkout.couponApply': { ar: 'تطبيق', en: 'Apply' },
  'checkout.products': { ar: 'المنتجات', en: 'Products' },
  'checkout.taxes': { ar: 'الضرائب', en: 'Taxes' },
  'checkout.discount': { ar: 'الخصم', en: 'Discount' },
  'checkout.total': { ar: 'الإجمالي', en: 'Total' },
  'checkout.codNote': {
    ar: 'الدفع كاش عند الاستلام. الإجمالي ده اللي هتدفعه للمندوب.',
    en: 'Payment is cash on delivery. This total is what you pay the courier.',
  },
  'checkout.placing': { ar: 'بنسجل الطلب…', en: 'Placing the order…' },
  'checkout.confirm': { ar: 'تأكيد الطلب', en: 'Confirm the order' },
  'checkout.splitNote': {
    ar: 'هيتعمل طلب واحد لكل متجر، وكل متجر بيشحن لوحده.',
    en: 'One order is made for each shop, and each shop ships on its own.',
  },
};
