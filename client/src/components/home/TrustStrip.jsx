import { Check, Heart, Truck, Undo2 } from 'lucide-react';

import { useCopy } from '../../lib/copy';
import { nameOf } from '../../lib/format';
import { useSiteSettings } from '../../lib/site-settings';
import { Reveal } from '../Reveal';

const ICONS = { truck: Truck, undo: Undo2, check: Check, heart: Heart };

/** Four small reassurances under the grid. */
export function TrustStrip() {
  const site = useSiteSettings();
  const t = useCopy();

  return (
    <section
      aria-label={t('trust.label')}
      className="mx-auto mt-7 grid w-full max-w-[1280px] grid-cols-4 gap-3 px-5 max-[1024px]:grid-cols-2 max-[760px]:gap-2.5 max-[560px]:grid-cols-1 max-[560px]:px-3.5"
    >
      {site.trust.map((item, index) => {
        const Icon = ICONS[item.icon] || Check;
        return (
          <Reveal
            key={nameOf(item.title)}
            delay={index}
            className="flex items-center gap-3 rounded-md border border-line bg-surface p-3.5 transition-all duration-300 ease-out-soft hover:-translate-y-[3px] hover:border-line-strong hover:shadow-2 max-[760px]:gap-2.5 max-[760px]:p-3"
          >
            <Icon
              className="h-[26px] w-[26px] shrink-0 text-link-text"
              strokeWidth={1.6}
              aria-hidden="true"
            />
            <div className="flex flex-col leading-[1.4]">
              <strong className="font-head text-sm">{nameOf(item.title)}</strong>
              <span className="text-xs text-muted">{nameOf(item.text)}</span>
            </div>
          </Reveal>
        );
      })}
    </section>
  );
}
