import { dayKey, weeksBack, type Day } from '@fitsync/shared-types';
import React, { useEffect, useRef } from 'react';
import { count } from '../lib/format';

const longDay = (date: Date) => date.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' });
export const dayText = (day: Day | undefined) => (day ? `${count(day.sets, 'set')}, ${count(day.exercises, 'exercise')}, ${count(Object.keys(day.muscles).length, 'muscle')}` : 'No training');

export const Scale: React.FC = () => (
  <span className="inline-flex shrink-0 items-center gap-1 text-xs text-on-surface-variant" role="img" aria-label="From less to more">less {[0, 1, 2, 3, 4].map((n) => <i key={n} className="size-3 rounded-[3px]" style={{ background: `var(--step-${n})` }} />)} more</span>
);

/** A whole year, one square for each day. The brighter the square, the more was done. */
const Squares: React.FC<{ days: Map<string, Day>; chosen: string | null; onChoose: (key: string | null) => void }> = ({ days, chosen, onChoose }) => {
  const box = useRef<HTMLDivElement>(null);
  const weeks = weeksBack(53);
  const today = dayKey(new Date());
  const focus = chosen ?? today;
  useEffect(() => {
    box.current?.scrollTo({ left: box.current.scrollWidth });
  }, []);
  const move = (e: React.KeyboardEvent) => {
    const by = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1 }[e.key];
    if (!by) return;
    e.preventDefault();
    const date = new Date(`${focus}T12:00`);
    date.setDate(date.getDate() + by);
    const key = dayKey(date);
    if (key > today || key < dayKey(weeks[0][0])) return;
    onChoose(key);
    requestAnimationFrame(() => box.current?.querySelector<HTMLElement>(`[data-day="${key}"]`)?.focus());
  };
  return (
    <div>
      <div className="flex gap-2">
        <div className="grid grid-rows-7 gap-1 pt-5 text-xs leading-none text-on-surface-variant" aria-hidden>{['Mon', '', 'Wed', '', 'Fri', '', 'Sun'].map((d, i) => <span key={i} className="flex h-4 items-center">{d}</span>)}</div>
        <div ref={box} className="min-w-0 flex-1 overflow-x-auto pb-2" onKeyDown={move}>
          <div className="relative flex w-max min-w-full justify-between gap-1 pt-5" role="group" aria-label={`${days.size} training days this year`}>
            {weeks.map((week, i) => {
              const first = week.find((d) => d.getDate() === 1);
              return (
                <div key={i} className="relative grid grid-rows-7 gap-1">
                  {first && i < 51 && <span className="absolute -top-5 left-0 text-xs text-on-surface-variant" aria-hidden>{first.toLocaleDateString([], { month: 'short' })}</span>}
                  {week.map((date) => {
                    const key = dayKey(date);
                    if (key > today) return <span key={key} className="size-4" />;
                    const day = days.get(key);
                    return <button key={key} type="button" data-day={key} tabIndex={key === focus ? 0 : -1} aria-pressed={key === chosen} aria-label={`${longDay(date)}: ${dayText(day)}`} title={`${longDay(date)}: ${dayText(day)}`} onClick={() => onChoose(key === chosen ? null : key)} className="day-square" style={{ background: `var(--step-${day?.level ?? 0})` }} />;
                  })}
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <p className="mt-3 flex flex-wrap items-center justify-between gap-3" aria-live="polite">{chosen ? <b>{longDay(new Date(`${chosen}T12:00`))}: {dayText(days.get(chosen))}</b> : <span className="text-on-surface-variant">Click a day to see it</span>}<Scale /></p>
    </div>
  );
};

export default Squares;
