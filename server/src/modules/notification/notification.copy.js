import { formatMoney } from '../../shared/money/index.js';

const isolate = (value) => (value === null || value === undefined || value === '' ? '' : `\u2066${value}\u2069`);

/**
 * The Arabic wording of one notification, composed once for the email.
 *
 * The API never sends this text: the client builds its own copy from the status
 * code, the same way it builds every user-facing message from an error code. The
 * email is the one place the sentence has to be written on the server, because
 * there is no client there.
 */

const ORDER_STATUS = {
  pending: {
    title: 'وصلنا طلبك',
    body: (data) =>
      `استلمنا طلب ${isolate(data.sellerOrderNumber)} من ${data.storeName}، ومستنيين تأكيد المتجر.`,
  },
  confirmed: {
    title: 'المتجر أكد طلبك',
    body: (data) => `أكد ${data.storeName} طلب ${isolate(data.sellerOrderNumber)}، وهيبدأ يجهّزه.`,
  },
  processing: {
    title: 'طلبك بيتجهّز',
    body: (data) => `${data.storeName} بدأ يجهّز طلب ${isolate(data.sellerOrderNumber)}.`,
  },
  shipped: {
    title: 'طلبك في الطريق',
    body: (data) =>
      `${data.storeName} سلّم طلب ${isolate(data.sellerOrderNumber)} لشركة الشحن.` +
      (data.trackingNumber ? ` رقم التتبع ${isolate(data.trackingNumber)}.` : ''),
  },
  delivered: {
    title: 'طلبك وصل',
    body: (data) =>
      `تم تسليم طلب ${isolate(data.sellerOrderNumber)}. نتمنى يكون عجبك، ويسعدنا تقييمك.`,
  },
  cancelled: {
    title: 'طلبك اتلغى',
    body: (data) =>
      `اتلغى طلب ${isolate(data.sellerOrderNumber)}${data.reason ? `: ${data.reason}` : '.'}`,
  },
  delivery_failed: {
    title: 'محاولة التسليم ما نجحتش',
    body: (data) =>
      `شركة الشحن ما قدرتش تسلّم طلب ${isolate(data.sellerOrderNumber)}. هيتواصلوا معاك تاني.`,
  },
  returned: {
    title: 'الطلب رجع للمتجر',
    body: (data) => `رجع طلب ${isolate(data.sellerOrderNumber)} للمتجر ${data.storeName}.`,
  },
};

const SHIPMENT_STATUS = {
  picked_up: {
    title: 'شركة الشحن استلمت الشحنة',
    body: (data) => `شحنة ${isolate(data.sellerOrderNumber)} بقت مع شركة الشحن.`,
  },
  in_transit: {
    title: 'شحنتك في الطريق',
    body: (data) => `شحنة ${isolate(data.sellerOrderNumber)} اتحركت وفي الطريق ليك.`,
  },
  out_for_delivery: {
    title: 'الشحنة مع المندوب',
    body: (data) => `شحنة ${isolate(data.sellerOrderNumber)} خرجت للتسليم النهارده.`,
  },
  delivered: {
    title: 'الشحنة وصلت',
    body: (data) => `شركة الشحن بتقول إن شحنة ${isolate(data.sellerOrderNumber)} وصلت.`,
  },
  delivery_failed: {
    title: 'محاولة تسليم ما نجحتش',
    body: (data) => `شركة الشحن ما قدرتش تسلّم شحنة ${isolate(data.sellerOrderNumber)}.`,
  },
  returned_to_sender: {
    title: 'الشحنة رجعت للمتجر',
    body: (data) => `شحنة ${isolate(data.sellerOrderNumber)} رجعت للمتجر ${data.storeName}.`,
  },
};

function compose(table, data, fallbackTitle) {
  const entry = table[data.status] ?? {
    title: fallbackTitle,
    body: () => `في تحديث على طلب ${isolate(data.sellerOrderNumber)}.`.trim(),
  };

  return { title: entry.title, body: entry.body(data) };
}

function withMoney(data) {
  if (!Number.isFinite(data?.total)) return data;

  return { ...data, totalText: formatMoney(data.total) };
}

function emailHtml({ title, body, orderNumber }) {
  return `
    <div dir="rtl" style="font-family: system-ui, sans-serif; line-height: 1.8">
      <h2 style="margin: 0 0 8px">${title}</h2>
      <p style="margin: 0 0 8px">${body}</p>
      <p style="margin: 0; color: #5f665e">رقم الطلب ${isolate(orderNumber)}</p>
    </div>
  `.trim();
}

export function orderStatusCopy(rawData) {
  const data = withMoney(rawData);
  const { title, body } = compose(ORDER_STATUS, data, 'تحديث على طلبك');

  return {
    subject: `${title} — طلب ${data.orderNumber ?? ''}`.trim(),
    title,
    body,
    text: [body, '', `رقم الطلب ${data.orderNumber ?? ''}`].join('\n'),
    html: emailHtml({ title, body, orderNumber: data.orderNumber }),
  };
}

export function shipmentStatusCopy(rawData) {
  const data = withMoney(rawData);
  const { title, body } = compose(SHIPMENT_STATUS, data, 'تحديث على شحنتك');

  return {
    subject: `${title} — طلب ${data.orderNumber ?? ''}`.trim(),
    title,
    body,
    text: [body, '', `رقم الطلب ${data.orderNumber ?? ''}`].join('\n'),
    html: emailHtml({ title, body, orderNumber: data.orderNumber }),
  };
}

/**
 * The email a seller gets when the account their money lands in changes.
 *
 * It carries the masked number and no order, because it is not about a parcel:
 * it is the one message that tells a seller something moved that they did not
 * move, while there is still time to stop it.
 */
export function payoutChangedCopy({ storeName, masked }) {
  const title = 'حساب التحصيل اتغيّر';
  const body =
    `حساب التحصيل بتاع ${isolate(storeName)} بقى ${isolate(masked)}، والفلوس هتتحول عليه من الطلب اللي بعده.` +
    ' لو مش انت اللي غيرته، غيّر كلمة السر على طول وكلّم فريق دكان.';

  return {
    subject: title,
    title,
    body,
    text: body,
    html: `
    <div dir="rtl" style="font-family: system-ui, sans-serif; line-height: 1.8">
      <h2 style="margin: 0 0 8px">${title}</h2>
      <p style="margin: 0">${body}</p>
    </div>
  `.trim(),
  };
}
