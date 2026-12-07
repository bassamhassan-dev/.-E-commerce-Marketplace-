import { arabicCount, formatCount, formatMoney, toArabicDigits } from '../../../lib/format';
import { ORDER_FLOW, ORDER_OFF_FLOW, orderStatus } from '../../../lib/orderStatus';
import { cn } from '../../../lib/utils';
import { Empty, Panel } from '../../backoffice/Panel';

const TONE_DOT = {
  gold: 'bg-gold text-ink',
  tint: 'bg-link-tint text-link-deep',
  ink: 'bg-ink text-gold',
  link: 'bg-link text-white',
  crimson: 'bg-danger-tint text-danger',
  muted: 'bg-surface2 text-muted',
};

/**
 * Where the parcels are right now.
 *
 * The rows follow the order the states happen in, because that is the shape of
 * the question ("what is stuck where"), not a count of every code in the
 * database. States off the happy path appear only when they have something in
 * them, after the flow and quieter, so a cancellation is visible without
 * shouting over the work that is still moving.
 */
export function PipelineCard({ pipeline, live, stalePending }) {
  const byStatus = new Map(pipeline.map((row) => [row.status, row]));
  const onFlow = ORDER_FLOW.map((status) => byStatus.get(status)).filter(Boolean);
  const offFlow = ORDER_OFF_FLOW.map((status) => byStatus.get(status)).filter(
    (row) => row && row.count > 0,
  );
  const rows = [...onFlow, ...offFlow];
  const peak = Math.max(...rows.map((row) => row.count), 1);
  const hasOrders = rows.some((row) => row.count > 0);

  return (
    <Panel
      title="الطلبات فين دلوقتي"
      hint={
        hasOrders
          ? arabicCount(live, {
              one: 'طلب لسه محتاج حركة',
              two: 'طلبين لسه محتاجين حركة',
              few: 'طلبات لسه محتاجين حركة',
              many: 'طلب لسه محتاج حركة',
            })
          : 'مفيش طلبات مسجلة لسه'
      }
    >
      {hasOrders ? (
        <ul className="flex flex-col gap-2.5">
          {rows.map((row) => {
            const meta = orderStatus(row.status);
            const Icon = meta.Icon;
            const share = Math.round((row.count / peak) * 100);

            return (
              <li key={row.status} className="flex items-center gap-2.5">
                <span
                  className={cn(
                    'grid h-7 w-7 shrink-0 place-items-center rounded-sm',
                    TONE_DOT[meta.tone] ?? TONE_DOT.muted,
                  )}
                  aria-hidden="true"
                >
                  <Icon className="h-[14px] w-[14px]" strokeWidth={2.2} />
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="truncate font-head text-[12.5px] font-extrabold text-body">
                      {meta.label}
                    </p>
                    <p className="shrink-0 font-head text-[12.5px] font-extrabold text-body">
                      {formatCount(row.count)}
                    </p>
                  </div>
                  <div className="mt-1 flex items-center gap-2">
                    <span className="h-1.5 flex-1 overflow-hidden rounded-pill bg-surface2">
                      <span
                        className={cn(
                          'block h-full rounded-pill',
                          row.count > 0 ? 'bg-gold' : 'bg-transparent',
                        )}
                        style={{ width: `${share}%` }}
                      />
                    </span>
                    <span className="shrink-0 text-[10.5px] text-muted">
                      {formatMoney(row.value, { compact: true })}
                    </span>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <Empty
          Icon={orderStatus('pending').Icon}
          title="لسه مفيش طلبات"
          hint="أول ما حد يشتري من المتجر، الطلبات هتظهر هنا بحالتها."
        />
      )}

      {stalePending > 0 ? (
        <p className="mt-3 rounded-sm bg-gold-tint px-2.5 py-2 text-[11.5px] font-bold leading-relaxed text-gold-deep">
          {arabicCount(stalePending, {
            one: 'طلب مستني تأكيد',
            two: 'طلبين مستنيين تأكيد',
            few: 'طلبات مستنيين تأكيد',
            many: 'طلب مستني تأكيد',
          })} أكتر من {toArabicDigits(24)} ساعة.
        </p>
      ) : null}
    </Panel>
  );
}
