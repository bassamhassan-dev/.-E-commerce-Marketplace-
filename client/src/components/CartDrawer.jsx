import { Minus, Plus, ShoppingCart, Trash2 } from 'lucide-react';

import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { money } from '../lib/format';
import { FREE_SHIPPING_THRESHOLD } from '../lib/shipping';
import { cn } from '../lib/utils';
import { Button } from './ui/button';
import { Progress } from './ui/progress';
import { Sheet, SheetCloseButton, SheetTitle } from './ui/sheet';

/** The cart drawer: free-shipping meter, quantity steppers, persisted lines. */
export function CartDrawer() {
  const { items, count, total, isOpen, close, setQty, remove } = useCart();
  const { show } = useToast();

  const remaining = Math.max(0, FREE_SHIPPING_THRESHOLD - total);
  const isFree = total >= FREE_SHIPPING_THRESHOLD;
  const percent = Math.min(100, (total / FREE_SHIPPING_THRESHOLD) * 100);

  return (
    <Sheet open={isOpen} onOpenChange={(next) => (next ? null : close())}>
      <header className="flex items-center justify-between border-b border-line px-[18px] py-4">
        <SheetTitle className="flex items-center gap-2 text-lg font-extrabold">
          عربة التسوق
          <span className="grid h-6 min-w-6 place-items-center rounded-pill bg-gold px-[7px] text-xs font-extrabold text-ink">
            {count}
          </span>
        </SheetTitle>
        <SheetCloseButton aria-label="إغلاق العربة" />
      </header>

      <div className={cn('border-b border-line bg-surface2 px-[18px] pb-3.5 pt-3', isFree && 'text-link-text')}>
        <p className={cn('mb-2 text-[12.5px] font-bold text-body', isFree && 'text-link-text')}>
          {isFree
            ? 'مبروك — توصيل مجاني على هذا الطلب'
            : 'أضف منتجات بقيمة ' + remaining.toLocaleString('en-US') + ' ج.م للحصول على توصيل مجاني'}
        </p>
        <Progress value={percent} isFree={isFree} />
      </div>

      <div className="flex-1 overflow-y-auto px-[18px] pb-[18px] pt-2">
        {items.length ? (
          <ul>
            {items.map((line) => (
              <li
                key={line.id}
                className="grid grid-cols-[64px_minmax(0,1fr)_82px] gap-2.5 border-b border-line py-3.5"
              >
                <img
                  src={line.img}
                  alt=""
                  width={64}
                  height={64}
                  loading="lazy"
                  className="h-16 w-16 rounded-sm bg-surface2 object-cover"
                />
                <div className="flex min-w-0 flex-col gap-[7px] pe-1">
                  <p className="clamp-2 text-[13px] font-bold leading-[1.4]">{line.title}</p>
                  <p className="truncate text-[12.5px] text-muted">{money(line.price)}</p>
                  <div className="inline-flex items-center gap-0.5 self-start rounded-pill border border-line p-0.5">
                    <button
                      type="button"
                      onClick={() => setQty(line.id, line.qty - 1)}
                      aria-label="تقليل الكمية"
                      className="grid h-[26px] w-[26px] place-items-center rounded-full transition-colors hover:bg-surface2"
                    >
                      <Minus className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                    </button>
                    <span className="min-w-[22px] text-center text-[13px] font-extrabold">{line.qty}</span>
                    <button
                      type="button"
                      onClick={() => setQty(line.id, line.qty + 1)}
                      aria-label="زيادة الكمية"
                      className="grid h-[26px] w-[26px] place-items-center rounded-full transition-colors hover:bg-surface2"
                    >
                      <Plus className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                    </button>
                  </div>
                </div>
                <div className="flex shrink-0 flex-col items-end justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => remove(line.id)}
                    aria-label="احذف من العربة"
                    className="text-muted transition-colors hover:text-danger"
                  >
                    <Trash2 className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
                  </button>
                  <span className="font-head text-sm font-extrabold">{money(line.price * line.qty)}</span>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <div className="flex flex-col items-center gap-2 px-5 py-[60px] text-center text-muted">
            <ShoppingCart className="h-[46px] w-[46px] text-line-strong" strokeWidth={1.4} aria-hidden="true" />
            <p className="font-head text-base font-extrabold text-body">عربتك فاضية لسه.</p>
            <span className="text-[13px]">ابدأ من العروض الخاطفة أو من مختاراتنا.</span>
            <Button
              variant="outline"
              className="mt-2"
              onClick={() => {
                close();
                const grid = document.getElementById('grid');
                if (grid) grid.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
            >
              تصفّح المنتجات
            </Button>
          </div>
        )}
      </div>

      {items.length ? (
        <footer className="border-t border-line bg-surface px-[18px] pb-5 pt-4">
          <div className="mb-3 flex items-center justify-between text-sm text-muted">
            <span>الإجمالي</span>
            <strong className="font-head text-xl text-body">{money(total)}</strong>
          </div>
          <Button block onClick={() => show('الدفع غير مفعّل في هذه المرحلة')}>
            إتمام الشراء
          </Button>
          <p className="mt-2.5 text-center text-[11.5px] text-muted">
            الأسعار تشمل ضريبة القيمة المضافة. الشحن يُحسب عند الدفع.
          </p>
        </footer>
      ) : null}
    </Sheet>
  );
}
