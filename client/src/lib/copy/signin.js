/**
 * Signing in, making an account, and getting a password back.
 *
 * The error map is here too: the server answers with a code and the page says
 * what it means, in whichever language the reader is in.
 */
export const signin = {
  'signin.err.invalidCredentials': {
    ar: 'الإيميل أو كلمة السر مش صح.',
    en: 'That email or password is not right.',
  },
  'signin.err.emailRegistered': {
    ar: 'الإيميل ده معمول له حساب بالفعل. سجّل دخولك بدل ما تعمل حساب جديد.',
    en: 'That email already has an account. Sign in instead of making a new one.',
  },
  'signin.err.emailNotVerified': {
    ar: 'لازم تأكّد إيميلك الأول. شوف الإيميل اللي وصلك.',
    en: 'Confirm your email first. Look at the email that reached you.',
  },
  'signin.err.googleToken': {
    ar: 'الدخول بجوجل مش نافع المرة دي. جرّب تاني.',
    en: 'Signing in with Google did not work this time. Try again.',
  },
  'signin.err.googleEmailNotVerified': {
    ar: 'إيميل حساب جوجل ده مش متأكّد.',
    en: "That Google account's email is not confirmed.",
  },
  'signin.err.googleTaken': {
    ar: 'الإيميل ده مربوط بحساب جوجل تاني.',
    en: 'That email is linked to a different Google account.',
  },
  'signin.err.network': {
    ar: 'مش قادرين نوصل بالسيرفر. اتأكد من الاتصال وجرّب تاني.',
    en: 'We cannot reach the server. Check your connection and try again.',
  },
  'signin.err.timeout': {
    ar: 'السيرفر اتأخر في الرد. جرّب تاني.',
    en: 'The server was slow to answer. Try again.',
  },
  'signin.err.googleOff': {
    ar: 'الدخول بجوجل لسه مش متفعّل. استخدم إيميلك وكلمة السر.',
    en: 'Signing in with Google is not switched on yet. Use your email and password.',
  },
  'signin.err.confirmMismatch': {
    ar: 'كلمتا السر مش متطابقتين. اكتب نفس الكلمة في الخانتين.',
    en: 'The two passwords do not match. Type the same password in both fields.',
  },
  'signin.err.tooMany': {
    ar: 'محاولات كتير في وقت قصير. استنى شوية وجرّب تاني.',
    en: 'Too many attempts in a short time. Wait a little and try again.',
  },
  'signin.err.generic': {
    ar: 'حصلت مشكلة مش متوقعة. جرّب تاني.',
    en: 'Something unexpected went wrong. Try again.',
  },
  'signin.err.nameShort': {
    ar: 'اكتب اسمك (حرفين على الأقل).',
    en: 'Write your name (two letters at least).',
  },
  'signin.err.emailInvalid': { ar: 'اكتب إيميل صحيح.', en: 'Write an email that is correct.' },
  'signin.err.passwordShort': {
    ar: 'كلمة السر ٨ حروف على الأقل.',
    en: 'The password is 8 characters at least.',
  },
  'signin.err.passwordWeak': {
    ar: 'كلمة السر لازم فيها حرف ورقم.',
    en: 'The password needs a letter and a number.',
  },
  'signin.resetSent': {
    ar: 'لو الإيميل ده مسجّل عندنا، هيوصلك عليه لينك لإعادة تعيين كلمة السر.',
    en: 'If that email is registered with us, a link to reset the password will reach it.',
  },
  'signin.googleNote': {
    ar: 'الدخول بجوجل لسه مش متفعّل. استخدم إيميلك وكلمة السر تحت.',
    en: 'Signing in with Google is not switched on yet. Use your email and password below.',
  },
  'signin.title.register': { ar: 'حساب جديد', en: 'New account' },
  'signin.title.forgot': { ar: 'نسيت كلمة السر؟', en: 'Forgot your password?' },
  'signin.title.signin': { ar: 'تسجيل الدخول', en: 'Sign in' },
  'signin.action.register': { ar: 'أنشئ الحساب', en: 'Create the account' },
  'signin.action.forgot': { ar: 'ابعتلي لينك', en: 'Send me a link' },
  'signin.action.signin': { ar: 'دخول', en: 'Sign in' },
  'signin.back': { ar: 'رجوع', en: 'Back' },
  'signin.heroPre': { ar: 'سجّل دخولك، ', en: 'Sign in, ' },
  'signin.heroRegisterPre': { ar: 'افتح', en: 'Open' },
  'signin.heroRegisterEm': { ar: 'دكانك', en: 'your shop' },
  'signin.heroRegisterTail': { ar: '، وابدأ تبيع', en: ', and start selling' },
  'signin.heroEm': { ar: 'وكمّل طلبك', en: 'and finish your order' },
  'signin.bullet1': {
    ar: 'عربتك بتتحفظ على حسابك، مش على الجهاز',
    en: 'Your cart is kept on your account, not on this device',
  },
  'signin.bullet2': {
    ar: 'تتابع طلبك من التحضير لحد التسليم',
    en: 'Follow your order from packing to delivery',
  },
  'signin.bullet3': {
    ar: 'عناوينك ورقم التواصل محفوظين للمرة الجاية',
    en: 'Your addresses and contact number are kept for next time',
  },
  'signin.footNote': {
    ar: 'الدفع عند الاستلام، وإرجاع خلال ١٤ يوم.',
    en: 'Cash on delivery, and 14-day returns.',
  },
  'signin.sub.register': {
    ar: 'إيميل وكلمة سر، وخلاص.',
    en: 'An email and a password, that is all.',
  },
  'signin.sub.forgot': {
    ar: 'اكتب إيميلك وهنبعتلك لينك تعيّن بيه كلمة سر جديدة.',
    en: 'Write your email and we will send a link to set a new password.',
  },
  'signin.sub.signin': {
    ar: 'دخولك هيرجّعك للصفحة اللي كنت فيها.',
    en: 'Signing in takes you back to the page you were on.',
  },
  'signin.welcome': { ar: 'أهلاً بيك تاني في دكان.', en: 'Welcome back to Dokkan.' },
  'signin.google': { ar: 'الدخول بحساب جوجل', en: 'Sign in with Google' },
  'signin.or': { ar: 'أو', en: 'or' },
  'signin.fieldName': { ar: 'الاسم', en: 'Name' },
  'signin.fieldEmail': { ar: 'الإيميل', en: 'Email' },
  'signin.fieldConfirm': { ar: 'تأكيد كلمة السر', en: 'Confirm password' },
  'signin.fieldPassword': { ar: 'كلمة السر', en: 'Password' },
  'signin.passwordHint': {
    ar: '٨ حروف على الأقل، وفيها حرف ورقم.',
    en: '8 characters at least, with a letter and a number.',
  },
  'signin.showPassword': { ar: 'إظهار كلمة السر', en: 'Show the password' },
  'signin.hidePassword': { ar: 'إخفاء كلمة السر', en: 'Hide the password' },
  'signin.noAccount': { ar: 'معنديش حساب — أعمل واحد', en: 'I have no account, make one' },
  'signin.backToSignIn': { ar: 'رجوع لتسجيل الدخول', en: 'Back to signing in' },
};
