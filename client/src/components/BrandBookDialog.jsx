import { useEffect, useState } from 'react';

import { BRAND } from '../brand';
import { BrandMark } from './BrandMark';
import { Dialog, DialogCloseButton, DialogTitle } from './ui/dialog';

const TOKENS = [
  { token: '--color-ink', name: 'حبر — الأسطح الداكنة' },
  { token: '--color-ink2', name: 'حبر ٢ — السطح الثانوي' },
  { token: '--color-gold', name: 'ذهبي — التوقيع والأزرار' },
  { token: '--color-link', name: 'أخضر — الروابط على الورق فقط' },
  { token: '--color-paper', name: 'ورق — خلفية الصفحة' },
];

/**
 * The brand book. It reads the five hex values out of the live stylesheet with
 * getComputedStyle, so it can never drift from what the page is actually
 * rendering: change the theme, and this panel tells the truth on the next open.
 */
export function BrandBookDialog({ open, onOpenChange }) {
  const [hexes, setHexes] = useState({});

  useEffect(() => {
    if (!open) return;
    const styles = getComputedStyle(document.documentElement);
    const next = {};
    for (const { token } of TOKENS) {
      next[token] = styles.getPropertyValue(token).trim().toUpperCase();
    }
    setHexes(next);
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange} labelledBy="brandbook-title">
      <header className="flex items-start justify-between gap-4 border-b border-line px-[22px] pb-4 pt-5">
        <div>
          <p
            className="font-latin text-[11px] font-semibold uppercase tracking-[0.14em] text-link-text"
            dir="ltr"
          >
            Brand Kit
          </p>
          <DialogTitle id="brandbook-title" className="text-[21px] font-extrabold">
            هوية {BRAND.name}
          </DialogTitle>
        </div>
        <DialogCloseButton aria-label="إغلاق" />
      </header>

      <div className="flex flex-col gap-[22px] overflow-y-auto px-[22px] pb-6 pt-5">
        <section>
          <h3 className="mb-2.5 text-sm font-extrabold text-muted">الشعار</h3>
          <div className="flex items-center gap-2.5 rounded-md bg-[linear-gradient(165deg,var(--color-ink2),var(--color-ink))] p-[18px] font-head text-xl font-extrabold text-white">
            <BrandMark className="h-[30px] w-[30px]" />
            {BRAND.name}
          </div>
          <p className="mt-2 text-[12.5px] leading-[1.7] text-muted">
            العلامة هي حرف الدال مرسومة بخط واحد متصل بالذهبي، وفتحتها تُقرأ كمدخل متجر. حرف لا
            أيقونة، ولا قوس ابتسامة في الهوية كلها.
          </p>
        </section>

        <section>
          <h3 className="mb-2.5 text-sm font-extrabold text-muted">الألوان</h3>
          <ul className="grid grid-cols-5 gap-2 max-[560px]:grid-cols-2">
            {TOKENS.map(({ token, name }) => (
              <li
                key={token}
                className="flex flex-col gap-1.5 rounded-sm border border-line p-2.5 text-xs"
              >
                <span
                  className="block h-[34px] rounded-xs shadow-[inset_0_0_0_1px_rgba(15,30,27,0.08)]"
                  style={{ background: 'var(' + token + ')' }}
                />
                <b className="font-extrabold">{name}</b>
                <code className="font-latin text-[10.5px] text-muted" dir="ltr">
                  {token.replace('--color-', '--c-')} {hexes[token] || ''}
                </code>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[12.5px] leading-[1.7] text-muted">
            الذهبي يحمل نصاً بلون الحبر دائماً (تباين ٨٫٢:١). الأخضر الخام (٢٫٣:١ على الحبر) لا يُستخدم
            كنص على سطح داكن أبداً؛ في الوضع الداكن يُشتق منه لون أفتح بنفس الدرجة، ويظل الأخضر الخام
            كما هو في الهوية. الوضعان مشتقّان من نفس الخمسة، وكل القيم معرّفة في كتلة واحدة أعلى
            <code className="font-latin">index.css</code>.
          </p>
        </section>

        <section>
          <h3 className="mb-2.5 text-sm font-extrabold text-muted">الخطوط</h3>
          <p className="font-head text-lg font-extrabold">Cairo 800 — العناوين</p>
          <p className="font-body text-base">Cairo 400 / 600 — النصوص وأسماء المنتجات</p>
          <p className="font-latin text-[15px] tracking-[0.02em]">
            Archivo — الأرقام اللاتينية والكلمات الإنجليزية
          </p>
        </section>

        <section>
          <h3 className="mb-2.5 text-sm font-extrabold text-muted">الحركة</h3>
          <p className="text-[12.5px] leading-[1.7] text-muted">
            ظهور متدرّج عند التمرير، تكبير بطيء للصور عند التحويم، نبضة على عدّاد العربة عند الإضافة.
            كل الحركة تُلغى تلقائياً عند تفعيل «تقليل الحركة».
          </p>
        </section>
      </div>
    </Dialog>
  );
}
