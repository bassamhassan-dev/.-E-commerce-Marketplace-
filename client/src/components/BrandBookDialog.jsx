import { useCopy } from '../lib/copy';
import { useEffect, useState } from 'react';

import { brandName } from '../brand';
import { BrandMark } from './BrandMark';
import { Dialog, DialogCloseButton, DialogTitle } from './ui/dialog';

const TOKENS = [
  { token: '--color-ink', name: 'brand.ink' },
  { token: '--color-ink2', name: 'brand.ink2' },
  { token: '--color-gold', name: 'brand.gold' },
  { token: '--color-link', name: 'brand.link' },
  { token: '--color-paper', name: 'brand.paper' },
];

/**
 * The brand book. It reads the five hex values out of the live stylesheet with
 * getComputedStyle, so it can never drift from what the page is actually
 * rendering: change the theme, and this panel tells the truth on the next open.
 */
export function BrandBookDialog({ open, onOpenChange }) {
  const t = useCopy();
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
            {t('brand.title', { brand: brandName() })}
          </DialogTitle>
        </div>
        <DialogCloseButton aria-label={t('brand.close')} />
      </header>

      <div className="flex flex-col gap-[22px] overflow-y-auto px-[22px] pb-6 pt-5">
        <section>
          <h3 className="mb-2.5 text-sm font-extrabold text-muted">{t('brand.logoTitle')}</h3>
          <div className="flex items-center gap-2.5 rounded-md bg-[linear-gradient(165deg,var(--color-ink2),var(--color-ink))] p-[18px] font-head text-xl font-extrabold text-white">
            <BrandMark className="h-[30px] w-[30px]" />
            {brandName()}
          </div>
          <p className="mt-2 text-[12.5px] leading-[1.7] text-muted">
            {t('brand.logoBody')}</p>
        </section>

        <section>
          <h3 className="mb-2.5 text-sm font-extrabold text-muted">{t('brand.colorsTitle')}</h3>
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
            {t('brand.colorsBody')}<code className="font-latin">index.css</code>.
          </p>
        </section>

        <section>
          <h3 className="mb-2.5 text-sm font-extrabold text-muted">{t('brand.typeTitle')}</h3>
          <p className="font-head text-lg font-extrabold">{t('brand.typeHead')}</p>
          <p className="font-body text-base">{t('brand.typeBody')}</p>
          <p className="font-latin text-[15px] tracking-[0.02em]">
            {t('brand.typeLatin')}
          </p>
        </section>

        <section>
          <h3 className="mb-2.5 text-sm font-extrabold text-muted">{t('brand.motionTitle')}</h3>
          <p className="text-[12.5px] leading-[1.7] text-muted">
            {t('brand.motionBody')}</p>
        </section>
      </div>
    </Dialog>
  );
}
