import { useState } from 'react';

import { formatCount, formatMoney, shortDay } from '../../lib/format';
import { useCopy } from '../../lib/copy';
import { cn } from '../../lib/utils';
import { Panel } from './Panel';

const WIDTH = 720;
const HEIGHT = 190;
const PAD = { top: 14, bottom: 26, start: 10, end: 46 };

function pointsFor(values) {
  const plotWidth = WIDTH - PAD.start - PAD.end;
  const plotHeight = HEIGHT - PAD.top - PAD.bottom;
  const max = Math.max(...values, 1);
  const step = values.length > 1 ? plotWidth / (values.length - 1) : 0;

  // Oldest on the left, newest on the right, which is where a reader in
  // Arabic starts: the last day of the period is the first thing met.
  return values.map((value, index) => ({
    value,
    x: PAD.start + index * step,
    y: PAD.top + plotHeight - (value / max) * plotHeight,
  }));
}

function linePath(points) {
  return points.map((point, index) => `${index === 0 ? 'M' : 'L'}${point.x} ${point.y}`).join(' ');
}

function areaPath(points) {
  const base = HEIGHT - PAD.bottom;
  const last = points[points.length - 1];

  return `${linePath(points)} L${last.x} ${base} L${points[0].x} ${base} Z`;
}

const METRICS = [
  { key: 'value', label: 'bo.trend.value' },
  { key: 'orders', label: 'bo.trend.orders' },
];

/**
 * The shape of the last weeks.
 *
 * Two questions live in one chart because they are the same days: how much was
 * sold, and how many orders it took. A switch rather than two charts, so the
 * eye compares one shape at a time instead of guessing which line is which.
 */
export function TrendChart({ series, rangeDays }) {
  const t = useCopy();
  const [metric, setMetric] = useState('value');

  const values = series.map((day) =>
    metric === 'value' ? day.value.amount / 100 : day.orders,
  );
  const points = pointsFor(values);
  const total = values.reduce((sum, value) => sum + value, 0);
  const peak = Math.max(...values, 0);
  const busiest = series[values.indexOf(peak)];

  const format = (value) =>
    metric === 'value'
      ? formatMoney({ amount: value * 100 }, { compact: true })
      : t('bo.count.ordersShort', { count: value });

  const labelFor = (point) => {
    const day = series[points.indexOf(point)];
    return `${shortDay(day.date)} — ${format(point.value)}`;
  };

  return (
    <Panel
      title={t('bo.trend.title')}
      hint={t('bo.trend.hint', { days: formatCount(rangeDays) })}
      action={
        <div
          role="group"
          aria-label={t('bo.trend.metricAria')}
          className="inline-flex rounded-pill border border-line bg-surface2 p-0.5"
        >
          {METRICS.map((option) => (
            <button
              key={option.key}
              type="button"
              aria-pressed={metric === option.key}
              onClick={() => setMetric(option.key)}
              className={cn(
                'rounded-pill px-2.5 py-1 font-head text-[11px] font-extrabold transition-colors',
                metric === option.key ? 'bg-surface text-body shadow-1' : 'text-muted',
              )}
            >
              {t(option.label)}
            </button>
          ))}
        </div>
      }
    >
      <div className="flex flex-wrap items-end justify-between gap-2 pb-3">
        <div>
          <p className="font-head text-[21px] font-extrabold leading-none text-body">
            {metric === 'value'
              ? formatMoney({ amount: total * 100 })
              : t('bo.count.ordersShort', { count: total })}
          </p>
          <p className="mt-1 text-[11.5px] text-muted">
            {peak > 0 && busiest
              ? t('bo.trend.busiest', { day: shortDay(busiest.date), value: format(peak) })
              : t('bo.trend.empty')}
          </p>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="h-auto w-full"
        role="img"
        aria-label={t('bo.trend.summary', {
          days: formatCount(rangeDays),
          total:
            metric === 'value'
              ? formatMoney({ amount: total * 100 })
              : t('bo.count.ordersShort', { count: total }),
        })}
      >
        <defs>
          <linearGradient id="trend-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--color-gold)" stopOpacity="0.28" />
            <stop offset="100%" stopColor="var(--color-gold)" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {[0, 0.5, 1].map((share) => {
          const y = PAD.top + (HEIGHT - PAD.top - PAD.bottom) * share;
          return (
            <line
              key={share}
              x1={PAD.start}
              x2={WIDTH - PAD.end}
              y1={y}
              y2={y}
              stroke="var(--color-line)"
              strokeWidth="1"
              strokeDasharray={share === 1 ? '0' : '3 5'}
            />
          );
        })}

        {peak > 0 ? (
          <text
            x={WIDTH - PAD.end + 6}
            y={PAD.top + 4}
            textAnchor="start"
            fontSize="10.5"
            fontWeight="700"
            fill="var(--color-muted)"
          >
            {format(peak)}
          </text>
        ) : null}

        <path d={areaPath(points)} fill="url(#trend-fill)" />
        <path
          d={linePath(points)}
          fill="none"
          stroke="var(--color-gold)"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {points.map((point, index) => (
          <circle
            key={series[index].date}
            cx={point.x}
            cy={point.y}
            r={index === points.length - 1 ? 4 : 2.4}
            fill={index === points.length - 1 ? 'var(--color-gold)' : 'var(--color-surface)'}
            stroke="var(--color-gold)"
            strokeWidth="2"
          >
            <title>{labelFor(point)}</title>
          </circle>
        ))}

        <text
          x={PAD.start}
          y={HEIGHT - 6}
          textAnchor="start"
          fontSize="10.5"
          fontWeight="700"
          fill="var(--color-muted)"
        >
          {shortDay(series[0].date)}
        </text>
        <text
          x={WIDTH - PAD.end}
          y={HEIGHT - 6}
          textAnchor="end"
          fontSize="10.5"
          fontWeight="700"
          fill="var(--color-muted)"
        >
          {shortDay(series[series.length - 1].date)}
        </text>
      </svg>
    </Panel>
  );
}
