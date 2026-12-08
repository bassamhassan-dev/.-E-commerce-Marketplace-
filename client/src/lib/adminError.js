import { ApiError } from './api';

const MESSAGES = {
  NETWORK: 'مش قادرين نوصل بالسيرفر. اتأكد من الاتصال وجرّب تاني.',
  RATE_LIMITED: 'محاولات كتير في وقت قصير. استنى شوية وجرّب تاني.',
  TIMEOUT: 'السيرفر اتأخر في الرد. جرّب تاني.',
  DUPLICATE_KEY: 'الـ key ده مستخدم في كارت أو رف تاني. اختار واحد غيره.',
  ROUTE_NOT_FOUND: 'المسار ده مش موجود على السيرفر. اتأكد إن نسخة الـ API محدّثة.',
};

/**
 * The server's answer, said the way the person at the screen can act on it.
 *
 * A 503 for image uploads is not a bug the admin caused: it names a setting that
 * is missing, so its own message is passed through rather than replaced with
 * "something went wrong".
 */
export function adminMessage(error) {
  if (!(error instanceof ApiError)) return 'حصلت مشكلة مش متوقعة. جرّب تاني.';
  if (error.code === 'IMAGE_UPLOAD_UNAVAILABLE') {
    const missing = (error.details || []).map((detail) => detail.field).filter(Boolean);
    return missing.length
      ? `رفع الصور مش متظبط على السيرفر: ${missing.join(' و ')} مش موجودين في server/.env. حطهم واعمل ريستارت للـ API.`
      : 'رفع الصور مش متظبط على السيرفر.';
  }
  if (MESSAGES[error.code]) return MESSAGES[error.code];
  if (error.status === 403) return 'الحساب ده مش أدمن، فمش من حقه يفتح الصفحة دي.';
  if (error.status === 422 && error.details && error.details.length)
    return error.details[0].message;
  return error.message;
}

/** The server's field errors, keyed the way the form names its fields. */
export function fieldErrors(error) {
  const map = {};

  if (error instanceof ApiError && Array.isArray(error.details)) {
    for (const detail of error.details) {
      const field = String(detail.field || '').replace(/^body\./, '');
      if (field && !map[field]) map[field] = detail.message;
    }
  }

  return map;
}
