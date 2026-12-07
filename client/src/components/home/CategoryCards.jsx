import { ChevronLeft, Eye, Layers } from 'lucide-react';

import { BRAND } from '../../brand';
import { cn } from '../../lib/utils';
import { Reveal } from '../Reveal';
import { Button } from '../ui/button';

const SWATCHES = ['bg-ink', 'bg-ink2', 'bg-gold', 'bg-link', 'bg-paper'];

function Tile({ img, label, cat, onPick, hero = false }) {
  return (
    <a
      href="#grid"
      onClick={(event) => {
        event.preventDefault();
        onPick(cat);
      }}
      className={cn(
        'group/tile relative block overflow-hidden rounded-sm bg-surface2',
        hero ? 'aspect-[16/10]' : 'aspect-[1/0.86]',
      )}
    >
      <img
        src={img}
        alt={label}
        loading="lazy"
        width={820}
        height={820}
        className="h-full w-full object-cover transition-transform duration-[620ms] ease-out-soft group-hover/tile:scale-[1.09]"
      />
      {hero ? (
        <span className="absolute inset-0 flex flex-col justify-end gap-0.5 bg-[linear-gradient(0deg,rgba(15,30,27,0.9)_0%,rgba(15,30,27,0.1)_62%,transparent_100%)] p-3.5 text-white">
          <strong className="font-head text-[15px] font-extrabold">عوالم تفتح أبوابها</strong>
          <small className="text-[11.5px] text-[#C9D2DE]">أجهزة وأذرع تحكم وإكسسوارات</small>
        </span>
      ) : (
        <span className="absolute inset-x-0 bottom-0 bg-[linear-gradient(0deg,rgba(15,30,27,0.82),transparent)] px-2 pb-1.5 pt-3.5 text-[11.5px] font-bold text-white">
          {label}
        </span>
      )}
    </a>
  );
}

function CategoryLink({ label, cat, onPick }) {
  return (
    <a
      href="#grid"
      onClick={(event) => {
        event.preventDefault();
        onPick(cat);
      }}
      className="mt-auto inline-flex items-center gap-1 text-[13.5px] font-bold text-link-text transition-all duration-200 ease-out-soft hover:gap-2.5 hover:text-link-deep"
    >
      {label}
      <ChevronLeft className="h-[15px] w-[15px]" strokeWidth={2} aria-hidden="true" />
    </a>
  );
}

const cardClass =
  'flex flex-col gap-2.5 rounded-lg border border-line bg-surface p-3.5 shadow-2 transition-all duration-300 ease-out-soft hover:-translate-y-1 hover:shadow-3';

/** The four category cards that overlap the hero, including the dark brand card. */
export function CategoryCards({ onPick, onOpenBrandBook }) {
  return (
    <section
      id="cats"
      aria-label="تسوّق حسب القسم"
      className="relative z-5 mx-auto mt-10 grid w-full max-w-[1280px] grid-cols-4 gap-3 px-5 pb-2 max-[1024px]:grid-cols-2 max-[900px]:mt-7 max-[560px]:grid-cols-1 max-[560px]:gap-2.5 max-[560px]:px-3.5"
    >
      <Reveal
        as="article"
        className={cn(
          cardClass,
          'relative overflow-hidden border-ink-soft bg-[linear-gradient(165deg,var(--color-ink2)_0%,var(--color-ink)_100%)] text-white shadow-3 max-[560px]:order-first',
        )}
      >
        <span
          className="pointer-events-none absolute -top-[90px] end-[-90px] h-[220px] w-[220px] rounded-full"
          style={{ background: 'radial-gradient(circle, rgba(234,166,52,0.28), transparent 70%)' }}
          aria-hidden="true"
        />
        <div className="flex items-center justify-between gap-2">
          <span className="grid h-[34px] w-[34px] place-items-center rounded-[10px] bg-gold/16 text-gold">
            <Layers className="h-[18px] w-[18px]" strokeWidth={1.7} aria-hidden="true" />
          </span>
          <span
            className="font-latin text-[10.5px] font-semibold tracking-[0.3px] text-gold"
            dir="ltr"
          >
            UI/UX &amp; Brand Kit
          </span>
        </div>
        <h2 className="text-[17px] leading-[1.35] text-white">هوية {BRAND.name} المتكاملة</h2>
        <p className="text-[12.5px] leading-[1.65] text-[#B9C4D2]">
          دليل الألوان والخطوط والمكوّنات. كل ما يبني الشكل البصري للمتجر، في ملف واحد قابل للمشاركة.
        </p>
        <div className="flex gap-1.5" aria-hidden="true">
          {SWATCHES.map((swatch, index) => (
            <span
              key={swatch}
              className={cn(
                'h-[22px] w-[22px] rounded-[7px] shadow-[0_0_0_1px_rgba(255,255,255,0.18)] transition-transform duration-300 ease-out-soft group-hover:-translate-y-0.5',
                swatch,
              )}
              style={{ transitionDelay: index * 40 + 'ms' }}
            />
          ))}
        </div>
        <Button className="mt-auto" block onClick={onOpenBrandBook}>
          <Eye className="h-[18px] w-[18px]" strokeWidth={1.8} aria-hidden="true" />
          فتح دليل الهوية الكامل
        </Button>
      </Reveal>

      <Reveal as="article" delay={1} className={cardClass}>
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-extrabold">الأزياء والموضة</h2>
          <span className="font-head text-[11.5px] font-extrabold text-gold-deep">الأكثر طلباً</span>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <Tile img="/img/cat-f1.jpg" label="أحذية" cat="fashion" onPick={onPick} />
          <Tile img="/img/cat-f2.jpg" label="حقائب" cat="fashion" onPick={onPick} />
          <Tile img="/img/cat-f3.jpg" label="ساعات" cat="fashion" onPick={onPick} />
          <Tile img="/img/cat-f4.jpg" label="سنيكرز" cat="fashion" onPick={onPick} />
        </div>
        <CategoryLink label="تصفح كل الأزياء" cat="fashion" onPick={onPick} />
      </Reveal>

      <Reveal as="article" delay={2} className={cardClass}>
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-extrabold">إلكترونيات</h2>
          <span className="font-head text-[11.5px] font-extrabold text-link-text">جديد</span>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <Tile img="/img/cat-e1b.jpg" label="سماعات" cat="electronics" onPick={onPick} />
          <Tile img="/img/cat-e2.jpg" label="لابتوب" cat="electronics" onPick={onPick} />
          <Tile img="/img/cat-e3.jpg" label="سماعات أذن" cat="electronics" onPick={onPick} />
          <Tile img="/img/cat-e4.jpg" label="أذرع تحكم" cat="gaming" onPick={onPick} />
        </div>
        <CategoryLink label="تصفح الإلكترونيات" cat="electronics" onPick={onPick} />
      </Reveal>

      <Reveal as="article" delay={3} className={cardClass}>
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-extrabold">ألعاب الفيديو</h2>
          <span className="font-head text-[11.5px] font-extrabold text-danger">خصم ٤٠٪</span>
        </div>
        <Tile img="/img/cat-g1.jpg" label="معدات ألعاب فيديو" cat="gaming" onPick={onPick} hero />
        <CategoryLink label="تسوّق معدات الألعاب" cat="gaming" onPick={onPick} />
      </Reveal>
    </section>
  );
}
