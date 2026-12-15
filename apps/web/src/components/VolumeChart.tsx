import React from 'react';

export interface Week { label: string; volume: number }

const tons = (kg: number) => (kg >= 1000 ? `${(kg / 1000).toFixed(1)} t` : `${Math.round(kg)} kg`);

/** One bar per week. Plain HTML, so the numbers can be read, selected and spoken. */
const VolumeChart: React.FC<{ weeks: Week[] }> = ({ weeks }) => {
  const most = Math.max(...weeks.map((w) => w.volume), 1);
  return (
    <ol className="flex h-56 items-end gap-2 sm:gap-4">
      {weeks.map((week, i) => (
        <li key={week.label} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2">
          <span className="text-xs font-semibold tabular-nums">{week.volume ? tons(week.volume) : ''}</span>
          <span
            className={`w-full max-w-16 rounded-t-md ${i === weeks.length - 1 ? 'bg-primary' : 'bg-primary/40'}`}
            style={{ height: `${Math.max((week.volume / most) * 75, 1)}%` }}
            aria-hidden
          />
          <span className="whitespace-nowrap text-xs text-on-surface-variant">{week.label}</span>
        </li>
      ))}
    </ol>
  );
};

export default VolumeChart;
