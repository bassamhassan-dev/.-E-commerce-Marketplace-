/**
 * The customer's own account page, and the one row the back office shares with
 * it: whether a Google account is bound to this account, and the button that
 * binds or unbinds it.
 */
export const account = {
  'account.title': { ar: 'حسابي', en: 'My account' },
  'account.intro': {
    ar: 'بياناتك الأساسية، وطريقة الدخول على حسابك.',
    en: 'Your details, and how you sign in to your account.',
  },
  'account.details': { ar: 'بياناتك', en: 'Your details' },
  'account.name': { ar: 'الاسم', en: 'Name' },
  'account.email': { ar: 'الإيميل', en: 'Email' },
  'account.loading': { ar: 'بنحمّل حسابك…', en: 'Loading your account…' },
  'account.backToStore': { ar: 'رجوع للمتجر', en: 'Back to the shop' },
  'account.signInTitle': { ar: 'سجّل الدخول تشوف حسابك', en: 'Sign in to see your account' },
  'account.signInBody': {
    ar: 'بيانات حسابك وربط Google بيفتحوا بعد تسجيل الدخول.',
    en: 'Your details and the Google link open once you sign in.',
  },
  'account.signIn': { ar: 'تسجيل الدخول', en: 'Sign in' },

  'account.googleTitle': { ar: 'Google', en: 'Google' },
  'account.googleHint': {
    ar: 'اربط حساب Google بالحساب اللي انت داخل بيه دلوقتي، وبعدها تقدر تدخل بيه على نفس الحساب ده.',
    en: 'Link a Google account to the account you are signed in to now, and you can sign in with it to this same account afterwards.',
  },
  'account.googleLinked': { ar: 'مرتبط بـ {email}', en: 'Linked to {email}' },
  'account.googleLinkedNoEmail': { ar: 'مرتبط', en: 'Linked' },
  'account.googleNotLinked': { ar: 'مش مرتبط', en: 'Not linked' },
  'account.googleLink': { ar: 'ربط Google', en: 'Link Google' },
  'account.googleUnlink': { ar: 'إلغاء الربط', en: 'Unlink' },
  'account.googleLinking': { ar: 'بنجهّز Google…', en: 'Opening Google…' },
  'account.googleUnlinking': { ar: 'بنلغي الربط…', en: 'Unlinking…' },
  'account.googleLinkedToast': {
    ar: 'تم ربط Google بالحساب ده',
    en: 'Google is now linked to this account',
  },
  'account.googleUnlinkedToast': { ar: 'تم إلغاء ربط Google', en: 'Google is no longer linked' },
  'account.googleNotConfigured': {
    ar: 'ربط Google مش متفعّل على الموقع ده.',
    en: 'Google linking is not switched on for this site.',
  },
  'account.unlinkTitle': { ar: 'إلغاء ربط Google؟', en: 'Unlink Google?' },
  'account.unlinkBody': {
    ar: 'هتفضل تدخل بالإيميل وكلمة السر بتوعك زي الأول.',
    en: 'You will keep signing in with your email and password as before.',
  },
  'account.unlinkConfirm': { ar: 'إلغاء الربط', en: 'Unlink' },

  'account.err.taken': {
    ar: 'حساب Google ده مربوط بحساب تاني.',
    en: 'That Google account is already linked to another account.',
  },
  'account.err.onlySignIn': {
    ar: 'الحساب ده بيدخل بـ Google بس، فمينفعش تشيل الربط.',
    en: 'This account signs in with Google only, so the link cannot be removed.',
  },
  'account.err.token': {
    ar: 'Google رجّع بيانات مش صالحة، جرّب تاني.',
    en: 'Google returned something unusable. Try again.',
  },
  'account.err.generic': {
    ar: 'ماحصلش، جرّب تاني بعد شوية.',
    en: 'That did not go through. Try again in a moment.',
  },
};
