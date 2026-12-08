/**
 * Messages: the list of conversations, one thread, and the search in the header.
 */
export const chat = {
  'chat.notFound': {
    ar: 'المحادثة دي مش موجودة، أو مش من محادثاتك.',
    en: 'This conversation does not exist, or is not one of yours.',
  },
  'chat.loadFailed': {
    ar: 'مش قادرين نحمّل الرسايل دلوقتي.',
    en: 'We cannot load the messages right now.',
  },
  'chat.sendFailed': {
    ar: 'الرسالة مابعتتش، جرّب تاني',
    en: 'The message did not send. Try again.',
  },
  'chat.imageFailed': { ar: 'الصورة مابعتتش، جرّب تاني', en: 'The image did not send. Try again.' },
  'chat.olderFailed': {
    ar: 'مش قادرين نحمّل الرسايل الأقدم',
    en: 'We cannot load the older messages',
  },
  'chat.moment': { ar: 'لحظة…', en: 'One moment…' },
  'chat.signInTitle': { ar: 'الرسائل محتاجة تسجيل دخول', en: 'Messages need you to sign in' },
  'chat.signInBody': {
    ar: 'سجّل دخولك عشان تشوف محادثاتك مع البائعين.',
    en: 'Sign in to see your conversations with sellers.',
  },
  'chat.signIn': { ar: 'سجّل الدخول', en: 'Sign in' },
  'chat.pickConversation': {
    ar: 'اختار محادثة تبدأ منها',
    en: 'Pick a conversation to start from',
  },
  'chat.emptySellerView': {
    ar: 'كل رسايلك مع العملاء هنا، والرسايل الجديدة بتيجي لوحدها من غير ما تعمل تحديث.',
    en: 'All your messages with customers are here, and new ones arrive by themselves without a refresh.',
  },
  'chat.emptyShopperView': {
    ar: 'كل رسايلك مع البائعين هنا، والرسايل الجديدة بتيجي لوحدها من غير ما تعمل تحديث.',
    en: 'All your messages with sellers are here, and new ones arrive by themselves without a refresh.',
  },
  'chat.unknownLetter': { ar: '؟', en: '?' },
  'chat.noMessages': { ar: 'لسه مفيش رسايل', en: 'No messages yet' },
  'chat.image': { ar: 'صورة', en: 'Photo' },
  'chat.customerFallback': { ar: 'عميل', en: 'Customer' },
  'chat.conversationFallback': { ar: 'محادثة', en: 'Conversation' },
  'chat.you': { ar: 'أنت: ', en: 'You: ' },
  'chat.title': { ar: 'الرسائل', en: 'Messages' },
  'chat.search': { ar: 'دوّر في رسايلك', en: 'Search your messages' },
  'chat.loading': { ar: 'بنجيب رسايلك…', en: 'Getting your messages…' },
  'chat.noMatch': { ar: 'مفيش حد بالاسم ده', en: 'Nobody by that name' },
  'chat.tryOtherName': {
    ar: 'جرّب اسم تاني، أو امسح البحث.',
    en: 'Try another name, or clear the search.',
  },
  'chat.emptySellerFirst': {
    ar: 'أول ما يجيلك سؤال من عميل، المحادثة هتلاقيها هنا.',
    en: 'As soon as a customer asks you something, the conversation will be here.',
  },
  'chat.emptyShopperFirst': {
    ar: 'أول ما تسأل بائع عن أي منتج، المحادثة هتلاقيها هنا.',
    en: 'As soon as you ask a seller about a product, the conversation will be here.',
  },
  'chat.role.seller': { ar: 'بائع', en: 'Seller' },
  'chat.role.customer': { ar: 'عميل', en: 'Customer' },
  'chat.role.admin': { ar: 'إدارة دكان', en: 'Dokkan team' },
  'chat.imageAlt': { ar: 'صورة في المحادثة', en: 'An image in the conversation' },
  'chat.read': { ar: 'اتقرت', en: 'Read' },
  'chat.sent': { ar: 'اتبعتت', en: 'Sent' },
  'chat.backToMessages': { ar: 'رجوع للرسايل', en: 'Back to the messages' },
  'chat.messagesLoading': { ar: 'بنجيب الرسايل…', en: 'Getting the messages…' },
  'chat.loadingMore': { ar: 'بنحمّل…', en: 'Loading…' },
  'chat.olderMessages': { ar: 'الرسايل الأقدم', en: 'Older messages' },
  'chat.startTalking': { ar: 'ابدأ الكلام', en: 'Start talking' },
  'chat.noMessagesHere': {
    ar: 'مفيش رسايل في المحادثة دي لسه.',
    en: 'There are no messages in this conversation yet.',
  },
  'chat.addImage': { ar: 'أضف صورة', en: 'Add a photo' },
  'chat.pendingHint': {
    ar: 'الصورة دي هتتبعت مع رسالتك لما تدوس ابعت',
    en: 'This photo goes with your message when you press send',
  },
  'chat.removeImage': { ar: 'امسح الصورة', en: 'Remove the photo' },
  'chat.pendingAlt': { ar: 'الصورة اللي اخترتها', en: 'The photo you picked' },
  'chat.deleteImage': { ar: 'امسح الصورة من المحادثة', en: 'Delete the photo from the chat' },
  'chat.deleteFailed': {
    ar: 'الصورة ممسوحتش، جرّب تاني',
    en: 'The photo was not deleted. Try again.',
  },
  'chat.deleteStorageFailed': {
    ar: 'الصورة لسه في المحادثة: مش قادرين نمسحها من التخزين دلوقتي. جرّب تاني بعد شوية.',
    en: 'The photo is still in the chat: storage would not delete it. Try again in a moment.',
  },
  'chat.yourMessage': { ar: 'رسالتك', en: 'Your message' },
  'chat.uploading': { ar: 'بترفع الصورة…', en: 'Uploading the image…' },
  'chat.typeMessage': { ar: 'اكتب رسالتك…', en: 'Write your message…' },
  'chat.send': { ar: 'ابعت', en: 'Send' },
  'search.noResults': {
    ar: 'مفيش نتائج للكلمة دي. جرّب كلمة أقصر أو اسم قسم.',
    en: 'No results for that word. Try a shorter word, or a category name.',
  },
};
