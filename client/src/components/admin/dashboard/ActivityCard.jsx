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

import { useCopy } from '../../../lib/copy';
import { formatCount, nameOf, timeAgo } from '../../../lib/format';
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
  'seller.application.approve': {
    label: { ar: 'قبل طلب بائع', en: 'Approved a seller application' },
    Icon: BadgeCheck,
    tone: 'link',
  },
  'seller.application.reject': {
    label: { ar: 'رفض طلب بائع', en: 'Rejected a seller application' },
    Icon: CircleSlash,
    tone: 'danger',
  },
  'seller.application.request-information': {
    label: { ar: 'طلب بيانات إضافية من بائع', en: 'Asked a seller for more details' },
    Icon: TriangleAlert,
    tone: 'gold',
  },
  'store.suspend': { label: { ar: 'وقف متجر', en: 'Suspended a shop' }, Icon: Ban, tone: 'danger' },
  'store.reactivate': {
    label: { ar: 'رجّع متجر للعمل', en: 'Put a shop back to work' },
    Icon: Store,
    tone: 'link',
  },
  'product.hide': {
    label: { ar: 'خفى منتج من المتجر', en: 'Hid a product from the shop' },
    Icon: EyeOff,
    tone: 'gold',
  },
  'product.restore': {
    label: { ar: 'رجّع منتج للمتجر', en: 'Put a product back in the shop' },
    Icon: Eye,
    tone: 'link',
  },
  'commissionRate.create': {
    label: { ar: 'ظبط نسبة عمولة', en: 'Set a commission rate' },
    Icon: Percent,
    tone: 'ink',
  },
  'commissionPayment.create': {
    label: { ar: 'سجّل سداد عمولة', en: 'Recorded a commission payment' },
    Icon: HandCoins,
    tone: 'ink',
  },
  'remittance.reconcile': {
    label: { ar: 'طابق تحويل من شركة شحن', en: 'Reconciled a courier remittance' },
    Icon: Scale,
    tone: 'link',
  },
  'remittance.dispute': {
    label: { ar: 'فتح نزاع على تحويل', en: 'Opened a dispute on a remittance' },
    Icon: TriangleAlert,
    tone: 'danger',
  },
  'ledgerEntry.reverse': {
    label: { ar: 'عمل قيد عكسي', en: 'Posted a reversing entry' },
    Icon: Undo2,
    tone: 'gold',
  },
  'category.create': {
    label: { ar: 'أضاف تصنيف', en: 'Added a category' },
    Icon: Shapes,
    tone: 'muted',
  },
  'category.update': {
    label: { ar: 'عدّل تصنيف', en: 'Edited a category' },
    Icon: Shapes,
    tone: 'muted',
  },
  'category.delete': {
    label: { ar: 'حذف تصنيف', en: 'Deleted a category' },
    Icon: Shapes,
    tone: 'muted',
  },
  'promo.create': {
    label: { ar: 'أضاف كارت عرض', en: 'Added a promo card' },
    Icon: Tag,
    tone: 'muted',
  },
  /* The codes the server writes with an underscore, and the switches, which
     fell through to "إجراء على رف عروض": an audit row that says what it was
     done to but not what was done is not an audit row. */
  'seller.application.request_information': {
    label: { ar: 'طلب بيانات إضافية من بائع', en: 'Asked a seller for more details' },
    Icon: TriangleAlert,
    tone: 'gold',
  },
  /* The log records that a shelf's switch was changed, not which way, so the
     row says what it knows: the thing and the act, no invented direction. */
  'user.role': {
    label: { ar: 'غيّر صلاحية حساب', en: 'Changed an account role' },
    Icon: BadgeCheck,
    tone: 'gold',
  },
  'dealBlock.set_active': {
    label: { ar: 'عدّل تشغيل رف عروض', en: 'Changed a deal shelf' },
    Icon: Tag,
    tone: 'muted',
  },
  'promo.set_active': {
    label: { ar: 'عدّل تشغيل كارت عرض', en: 'Changed a promo card' },
    Icon: Tag,
    tone: 'muted',
  },
  'promo.update': {
    label: { ar: 'عدّل كارت عرض', en: 'Edited a promo card' },
    Icon: Tag,
    tone: 'muted',
  },
};

const VERBS = {
  create: { ar: 'أضاف', en: 'added' },
  update: { ar: 'عدّل', en: 'edited' },
  delete: { ar: 'حذف', en: 'deleted' },
  reorder: { ar: 'رتّب', en: 'reordered' },
  approve: { ar: 'قبل', en: 'approved' },
  reject: { ar: 'رفض', en: 'rejected' },
  requestInformation: { ar: 'طلب بيانات لـ', en: 'asked for details on' },
  suspend: { ar: 'وقف', en: 'suspended' },
  reactivate: { ar: 'رجّع', en: 'restored' },
  hide: { ar: 'خفى', en: 'hid' },
  restore: { ar: 'رجّع', en: 'restored' },
  reverse: { ar: 'عكس', en: 'reversed' },
  reconcile: { ar: 'طابق', en: 'reconciled' },
  dispute: { ar: 'فتح نزاع على', en: 'disputed' },
  save: { ar: 'حفظ', en: 'saved' },
};

const NOUNS = {
  category: { ar: 'تصنيف', en: 'a category' },
  product: { ar: 'منتج', en: 'a product' },
  promo: { ar: 'كارت عرض', en: 'a promo card' },
  dealBlock: { ar: 'رف عروض', en: 'a deal shelf' },
  brandWindow: { ar: 'الشباك', en: 'the window' },
  'seller.application': { ar: 'طلب بائع', en: 'a seller application' },
  store: { ar: 'متجر', en: 'a shop' },
  siteSettings: { ar: 'إعدادات الموقع', en: 'the site settings' },
  ledgerEntry: { ar: 'قيد', en: 'an entry' },
  remittance: { ar: 'تحويل', en: 'a remittance' },
  commissionRate: { ar: 'نسبة عمولة', en: 'a commission rate' },
  commissionPayment: { ar: 'سداد عمولة', en: 'a commission payment' },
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
  const verb = VERBS[parts.pop()] ?? { ar: 'إجراء على', en: 'action on' };
  const noun = NOUNS[parts.join('.')] ?? NOUNS[parts[parts.length - 1]] ?? { ar: '', en: '' };

  return {
    label: { ar: `${verb.ar} ${noun.ar}`.trim(), en: `${verb.en} ${noun.en}`.trim() },
    Icon: CircleSlash,
    tone: 'muted',
  };
}

/**
 * Nine identical rows in a card is a feed saying nothing nine times. Neighbours
 * with the same action become one row that carries the count, keeping the
 * newest time and the actor who did it first.
 */
function collapse(rows) {
  const groups = [];

  for (const row of rows) {
    const last = groups[groups.length - 1];
    if (last && last.action === row.action) {
      last.count += 1;
      continue;
    }
    groups.push({ ...row, count: 1 });
  }

  return groups;
}

/** The admin's own trail: decisions, in the order they were taken. */
export function ActivityCard({ rows }) {
  const t = useCopy();

  return (
    <Panel title={t('bo.ad.activity.title')} hint={t('bo.ad.activity.hint')}>
      {rows.length === 0 ? (
        <Empty
          Icon={BadgeCheck}
          title={t('bo.ad.activity.emptyTitle')}
          hint={t('bo.ad.activity.emptyHint')}
        />
      ) : (
        <ul className="flex flex-col">
          {collapse(rows).map((row) => {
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
                    {nameOf(meta.label)}
                  </p>
                  <p className="flex items-center gap-1.5 truncate text-[10.5px] text-muted">
                    <span className="truncate">
                      {row.actor ? `${row.actor} · ` : ''}
                      {timeAgo(row.at)}
                    </span>
                    {row.count > 1 ? (
                      <span className="shrink-0 rounded-pill bg-surface2 px-1.5 py-px font-head text-[10px] font-extrabold text-muted">
                        ×{formatCount(row.count)}
                      </span>
                    ) : null}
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
