import { useState } from 'react';
import { ArrowUp, MessageSquareHeart } from 'lucide-react';

import { brandName } from '../../brand';
import { useCopy } from '../../lib/copy';
import { nameOf } from '../../lib/format';
import { useSiteSettings } from '../../lib/site-settings';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { BrandMark } from '../BrandMark';
import { FeedbackDialog } from '../feedback/FeedbackDialog';

function label(text) {
  return text.replace('{brand}', brandName());
}

/** Footer: back-to-top bar, four columns + brand block, then the legal strip. */
export function Footer() {
  const reduced = useReducedMotion();
  const site = useSiteSettings();
  const t = useCopy();
  const [feedbackOpen, setFeedbackOpen] = useState(false);

  return (
    <footer className="mt-12">
      <button
        type="button"
        onClick={() => window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' })}
        className="flex min-h-12 w-full items-center justify-center gap-2 bg-ink2 font-head text-sm font-bold text-white transition-colors hover:bg-ink-soft hover:text-gold"
      >
        <ArrowUp className="h-[17px] w-[17px]" strokeWidth={1.9} aria-hidden="true" />
        {t('footer.backToTop')}
      </button>

      <div className="bg-ink py-10 pb-8.5">
        <div className="mx-auto grid w-full max-w-[1280px] grid-cols-[1.4fr_repeat(4,1fr)] gap-7 px-5 max-[1180px]:grid-cols-3 max-[760px]:grid-cols-2 max-[760px]:gap-5 max-[560px]:grid-cols-1 max-[560px]:px-3.5">
          <div className="flex flex-col gap-2 max-[1180px]:col-span-full">
            <BrandMark className="h-[34px] w-[34px]" />
            <p className="font-head text-[19px] font-extrabold text-white">{brandName()}</p>
            <p className="max-w-[230px] text-[12.5px] leading-[1.7] text-[#98A5B6]">
              {nameOf(site.footer.about) || t('footer.about')}
            </p>
            {/* The site's own inbox: a suggestion, a complaint, or a screen
                that does not work. It sits in the footer because it is about
                the site, not about an order. */}
            <button
              type="button"
              onClick={() => setFeedbackOpen(true)}
              className="mt-1 inline-flex w-fit items-center gap-1.5 rounded-pill border border-white/25 px-3 py-1.5 text-[12px] font-bold text-gold transition-colors hover:border-gold hover:bg-white/5"
            >
              <MessageSquareHeart className="h-3.5 w-3.5" strokeWidth={1.8} aria-hidden="true" />
              {t('footer.feedback')}
            </button>
          </div>

          {site.footer.columns.map((column) => (
            <nav key={nameOf(column.title)} aria-label={nameOf(column.title)}>
              <h3 className="mb-3 text-sm font-extrabold text-white">{nameOf(column.title)}</h3>
              <ul className="flex flex-col gap-2">
                {column.links.map((link) => (
                  <li key={nameOf(link.label)}>
                    <a
                      href="#"
                      className="text-[13px] text-[#A9B5C4] transition-all duration-200 ease-out-soft hover:ps-1 hover:text-gold"
                    >
                      {label(nameOf(link.label))}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
      </div>

      <div className="border-t border-ink-soft bg-ink py-4">
        <div className="mx-auto flex w-full max-w-[1280px] flex-wrap items-center justify-between gap-4 px-5 max-[560px]:justify-center max-[560px]:text-center max-[560px]:px-3.5">
          <p className="text-[12.5px] text-[#8E9BAB]">
            {t('footer.rights', { year: new Date().getFullYear(), brand: brandName() })}
          </p>
          <ul aria-label={t('footer.payLabel')} className="flex flex-wrap gap-2">
            {site.footer.payMethods.map((method) => (
              <li
                key={nameOf(method) || method}
                className="rounded-md bg-white/7 px-2.5 py-1 font-latin text-[11px] font-medium text-[#C3CCD8]"
              >
                {nameOf(method)}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <FeedbackDialog open={feedbackOpen} onOpenChange={setFeedbackOpen} />
    </footer>
  );
}
