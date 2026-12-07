import { Banknote, HandCoins, TriangleAlert, Truck } from 'lucide-react';

import { arabicCount, formatCount, formatMoney, timeAgo } from '../../../lib/format';
import { Panel } from '../../backoffice/Panel';

function Line({ Icon, label, hint, value, tone }) {
  return (
    <li className="flex items-center gap-2.5 border-b border-line py-2.5 last:border-0">
      <span
        className={
          tone === 'danger'
            ? 'grid h-8 w-8 shrink-0 place-items-center rounded-sm bg-danger-tint text-danger'
            : 'grid h-8 w-8 shrink-0 place-items-center rounded-sm bg-surface2 text-muted'
        }
      >
        <Icon className="h-4 w-4" strokeWidth={2.1} aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate font-head text-[12px] font-extrabold text-body">{label}</p>
        {hint ? <p className="mt-0.5 truncate text-[10.5px] text-muted">{hint}</p> : null}
      </div>
      <p className="shrink-0 font-head text-[13px] font-extrabold text-body">{value}</p>
    </li>
  );
}

/**
 * The shop's money, from the books rather than from the orders.
 *
 * A seller's question is not "what did I sell" but "what is mine and where is
 * it": with the courier, argued about, or already in the platform's hands as
 * commission. Every line here comes from the ledger or the collection record.
 */
export function SellerMoneyCard({ money, commissionOwed }) {
  const { owedToSeller, disputed, lastRemittance } = money;

  return (
    <Panel title="الفلوس" hint="من الدفتر نفسه، مش محسوبة تاني على الشاشة">
      <ul className="flex flex-col">
        <Line
          Icon={Truck}
          label="مستحق ليك عند شركة الشحن"
          hint={
            owedToSeller.orders > 0
              ? arabicCount(owedToSeller.orders, {
                  one: 'طلب واحد اتحصّل',
                  two: 'طلبين اتحصلوا',
                  few: 'طلبات اتحصلوا',
                  many: 'طلب اتحصّل',
                })
              : 'مفيش كاش متحصّل لسه'
          }
          value={formatMoney(owedToSeller.total)}
        />
        <Line
          Icon={TriangleAlert}
          tone={disputed.total.amount > 0 ? 'danger' : undefined}
          label="متنازع عليه"
          hint={
            disputed.orders > 0
              ? `${formatCount(disputed.orders)} طلب موقوف`
              : 'مفيش خلاف على أي تحويل'
          }
          value={formatMoney(disputed.total)}
        />
        <Line
          Icon={HandCoins}
          label="عمولة مستحقة للمنصة"
          hint="مديونية عليك، من الدفتر"
          value={formatMoney(commissionOwed)}
        />
        <Line
          Icon={Banknote}
          label="آخر تحويل"
          hint={
            lastRemittance
              ? `${timeAgo(lastRemittance.remittedAt)} — ${lastRemittance.status === 'reconciled' ? 'اتطابق' : 'مستني مطابقة'}`
              : 'مفيش تحويل مسجّل لسه'
          }
          value={lastRemittance ? formatMoney(lastRemittance.amount) : '—'}
        />
      </ul>
    </Panel>
  );
}
