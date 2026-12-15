import React from 'react';

export interface Week { label: string; volume: number }

const STEPS = [100, 250, 500, 1000, 2500, 5000, 10000, 25000, 50000];
const MOST_PLATES = 10;
const weight = (kg: number) => (kg >= 1000 ? `${(kg / 1000).toLocaleString([], { maximumFractionDigits: 1 })} t` : `${Math.round(kg)} kg`);

/** One barbell for each week. Every full plate is the same weight, and the last one shows what is left over. */
const BarbellChart: React.FC<{ weeks: Week[] }> = ({ weeks }) => {
  const most = Math.max(...weeks.map((w) => w.volume));
  const step = STEPS.find((s) => most / s <= MOST_PLATES) ?? most / MOST_PLATES;
  return (
    <figure>
      <ol className="flex flex-col gap-3">
        {weeks.map((week, row) => {
          const now = row === weeks.length - 1;
          const full = Math.floor(week.volume / step);
          const rest = week.volume / step - full;
          return (
            <li key={week.label} className="grid grid-cols-[4.75rem_minmax(0,1fr)_3.5rem] sm:grid-cols-[5.5rem_minmax(0,1fr)_3.75rem] items-center gap-3">
              <span className={now ? 'font-semibold' : 'text-on-surface-variant'}>{week.label}</span>
              <span className="barbell" aria-hidden>
                {Array.from({ length: full }, (_, i) => <i key={i} className={now ? 'plate plate-now' : 'plate'} style={{ animationDelay: `${row * 50 + i * 25}ms` }} />)}
                {rest > 0.05 && <i className={now ? 'plate plate-now' : 'plate'} style={{ height: `${35 + rest * 50}%`, animationDelay: `${row * 50 + full * 25}ms` }} />}
              </span>
              <span className="text-right font-bold tabular-nums">{weight(week.volume)}</span>
            </li>
          );
        })}
      </ol>
      <figcaption className="mt-4 flex items-center gap-2 text-xs text-on-surface-variant"><i className="plate !h-5 !w-2 !flex-none !animate-none" aria-hidden />One plate is {weight(step)}</figcaption>
    </figure>
  );
};

export default BarbellChart;
