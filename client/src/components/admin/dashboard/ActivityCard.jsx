import {
  BadgeCheck,
  Ban,
  CircleSlash,
  Eye,
  EyeOff,
  HandCoins,
  Percent,
  Scale,
  Shapes,
  Store,
  Tag,
  TriangleAlert,
  Undo2,
} from 'lucide-react';

import { timeAgo } from '../../../lib/format';
import { cn } from '../../../lib/utils';
import { Empty, Panel } from '../../backoffice/Panel';

/**
 * What an admin did, in the words an admin would use.
 *
 * The server sends the code it wrote to the audit log (`store.suspend`); the
 * sentence is a display concern, so it lives here with the icon. The verbs and
 * the nouns are read separately, which means a code this map has never seen
 * still comes out as "عدّل منتج" rather than a raw dotted string: an audit feed
 * that hides rows is worse than one that reads plainly.
 */
const ACTIONS = {
  'seller.application.approve': { label: 'قبل طلب بائع', Icon: BadgeCheck, tone: 'link' },
  'seller.application.reject': { label: 'رفض طلب بائع', Icon: CircleSlash, tone: 'danger' },
  'seller.application.request-information': {
    label: 'طلب بيانات إضافية من بائع',
    Icon: TriangleAlert,
    tone: 'gold',
  },
  'store.suspend': { label: 'وقف متجر', Icon: Ban, tone: 'danger' },
  'store.reactivate': { label: 'رجّع متجر للعمل', Icon: Store, tone: 'link' },
  'product.hide': { label: 'خفى منتج من المتجر', Icon: EyeOff, tone: 'gold' },
  'product.restore': { label: 'رجّع منتج للمتجر', Icon: Eye, tone: 'link' },
  'commissionRate.create': { label: 'ظبط نسبة عمولة', Icon: Percent, tone: 'ink' },
  'commissionPayment.create': { label: 'سجّل سداد عمولة', Icon: HandCoins, tone: 'ink' },
  'remittance.reconcile': { label: 'طابق تحويل من شركة شحن', Icon: Scale, tone: 'link' },
  'remittance.dispute': { label: 'فتح نزاع على تحويل', Icon: TriangleAlert, tone: 'danger' },
  'ledgerEntry.reverse': { label: 'عمل قيد عكسي', Icon: Undo2, tone: 'gold' },
  'category.create': { label: 'أضاف تصنيف', Icon: Shapes, tone: 'muted' },
  'category.update': { label: 'عدّل تصنيف', Icon: Shapes, tone: 'muted' },
  'category.delete': { label: 'حذف تصنيف', Icon: Shapes, tone: 'muted' },
  'promo.create': { label: 'أضاف كارت عرض', Icon: Tag, tone: 'muted' },
  'promo.update': { label: 'عدّل كارت عرض', Icon: Tag, tone: 'muted' },
};

const VERBS = {
  create: 'أضاف',
  update: 'عدّل',
  delete: 'حذف',
  reorder: 'رتّب',
  approve: 'قبل',
  reject: 'رفض',
  requestInformation: 'طلب بيانات لـ',
  suspend: 'وقف',
  reactivate: 'رجّع',
  hide: 'خفى',
  restore: 'رجّع',
  reverse: 'عكس',
  reconcile: 'طابق',
  dispute: 'فتح نزاع على',
  save: 'حفظ',
};

const NOUNS = {
  category: 'تصنيف',
  product: 'منتج',
  promo: 'كارت عرض',
  dealBlock: 'رف عروض',
  brandWindow: 'الشباك',
  'seller.application': 'طلب بائع',
  store: 'متجر',
  ledgerEntry: 'قيد',
  remittance: 'تحويل',
  commissionRate: 'نسبة عمولة',
  commissionPayment: 'سداد عمولة',
};

const TONE = {
  link: 'bg-link-tint text-link-deep',
  danger: 'bg-danger-tint text-danger',
  gold: 'bg-gold-tint text-gold-deep',
  ink: 'bg-ink text-gold',
  muted: 'bg-surface2 text-muted',
};

function describe(action) {
  if (ACTIONS[action]) return ACTIONS[action];

  const parts = String(action || '').split('.');
  const verb = VERBS[parts.pop()] ?? 'إجراء على';
  const noun = NOUNS[parts.join('.')] ?? NOUNS[parts[parts.length - 1]] ?? '';

  return { label: `${verb} ${noun}`.trim(), Icon: CircleSlash, tone: 'muted' };
}

/** The admin's own trail: decisions, in the order they were taken. */
export function ActivityCard({ rows }) {
  return (
    <Panel title="آخر قرارات الإدارة" hint="من سجل التدقيق، بترتيب الوقت">
      {rows.length === 0 ? (
        <Empty
          Icon={BadgeCheck}
          title="مفيش قرارات لسه"
          hint="أول قرار أدمن (اعتماد بائع، تعليق متجر، عمولة) هيظهر هنا."
        />
      ) : (
        <ul className="flex flex-col">
          {rows.map((row) => {
            const meta = describe(row.action);
            const Icon = meta.Icon;

            return (
              <li
                key={`${row.at}-${row.action}-${row.resourceId}`}
                className="flex items-start gap-2.5 border-b border-line py-2 last:border-b-0"
              >
                <span
                  className={cn(
                    'mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-sm',
                    TONE[meta.tone] ?? TONE.muted,
                  )}
                  aria-hidden="true"
                >
                  <Icon className="h-[13px] w-[13px]" strokeWidth={2.2} />
                </span>

                <div className="min-w-0 flex-1">
                  <p className="truncate font-head text-[12px] font-extrabold text-body">
                    {meta.label}
                  </p>
                  <p className="truncate text-[10.5px] text-muted">
                    {row.actor ? `${row.actor} · ` : ''}
                    {timeAgo(row.at)}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}
