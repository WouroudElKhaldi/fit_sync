import React from 'react';
import BarbellChart from '../components/BarbellChart';
import { Empty, Loading, Problem } from '../components/Page';
import BodyMap from '../library/BodyMap';
import { useLibrary } from '../library/useLibrary';
import { clock, fullDate } from '../lib/format';
import { useApi } from '../lib/useApi';

export interface AnalysisData {
  weeks: { endsAt: string; sessions: number; sets: number; volume: number; minutes: number }[];
  streak: number;
  total: { sessions: number; volume: number; minutes: number };
  last28Days: { done: number; planned: number };
  days: string[];
  muscles: { id: string; name: string; setsPerWeek: number; before: number }[];
  balance: { push: number; pull: number };
  time: { set: number | null; rest: number | null; workout: number | null };
  strength: { id: string; name: string; change: number; points: { at: string; best: number; weight: number; reps: number }[] }[];
  advice: string[];
}
const ENOUGH = 10; // Sets a week where most people grow well

const Spark: React.FC<{ values: number[] }> = ({ values }) => {
  const [low, high] = [Math.min(...values), Math.max(...values)];
  const points = values.map((v, i) => `${(i / Math.max(1, values.length - 1)) * 116 + 2},${36 - ((v - low) / (high - low || 1)) * 32}`);
  return <svg viewBox="0 0 120 38" className="h-10 w-32 shrink-0" aria-hidden><polyline points={points.join(' ')} fill="none" stroke="var(--color-primary)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" /></svg>;
};

/** Twelve weeks of squares, one for each day. */
const Calendar: React.FC<{ days: string[] }> = ({ days }) => {
  const trained = new Map<string, number>();
  for (const d of days) trained.set(new Date(d).toDateString(), (trained.get(new Date(d).toDateString()) ?? 0) + 1);
  const start = new Date();
  start.setHours(12, 0, 0, 0);
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7) - 11 * 7);
  return (
    <div role="img" aria-label={`${trained.size} training days in twelve weeks`} className="grid w-full max-w-md grid-flow-col grid-rows-7 gap-1.5">
      {Array.from({ length: 84 }, (_, i) => {
        const day = new Date(start);
        day.setDate(day.getDate() + i);
        const on = trained.has(day.toDateString());
        return <span key={i} title={fullDate(day)} className={`aspect-square rounded-[4px] ${on ? 'bg-primary' : day.getTime() > Date.now() ? 'opacity-0' : 'bg-surface-container-highest'}`} />;
      })}
    </div>
  );
};

const Analysis: React.FC<{ userId: string }> = ({ userId }) => {
  const { data, error, reload } = useApi<AnalysisData>(`/analysis/${userId}`);
  const { library } = useLibrary();
  if (error) return <Problem message={error} onRetry={reload} />;
  if (!data || !library) return <Loading />;
  if (!data.total.sessions) return <div className="card"><Empty icon="query_stats" title="Nothing to analyse yet">The numbers start with the first finished workout.</Empty></div>;

  const levels: Record<string, number> = {};
  for (const m of data.muscles) for (const part of library.muscles.find((x) => x.id === m.id)?.map ?? []) levels[part] = Math.max(levels[part] ?? 0, Math.min(1, m.setsPerWeek / ENOUGH));
  const trained = data.muscles.filter((m) => m.setsPerWeek > 0);
  const most = Math.max(ENOUGH, ...trained.map((m) => m.setsPerWeek));
  const sides = data.balance.push + data.balance.pull;

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
      <section className="block-card tone tone-lilac xl:col-span-2">
        <h2 className="mb-3">What stands out</h2>
        <ul className="grid gap-3 md:grid-cols-3">{data.advice.length ? data.advice.map((text) => <li key={text} className="rounded-lg bg-surface-container-high p-4 font-medium">{text}</li>) : <li>Well balanced. Keep going.</li>}</ul>
      </section>
      <section className="card">
        <h2>Muscles</h2>
        <p className="mb-4 mt-1 text-on-surface-variant">Sets a week, over the last four weeks. Helping muscles count half.</p>
        <div className="grid items-center gap-6 sm:grid-cols-[auto_1fr] xl:grid-cols-1">
          <BodyMap levels={levels} label={`Most trained: ${trained.slice(0, 3).map((m) => m.name).join(', ')}`} className="h-72" />
          <ul className="grid gap-x-8 gap-y-2 xl:grid-flow-col xl:grid-cols-2 xl:grid-rows-6">
            {data.muscles.slice(0, 12).map((m) => (
              <li key={m.id} className="grid grid-cols-[6.5rem_1fr_2.5rem] items-center gap-2">
                <span className={m.setsPerWeek ? '' : 'text-on-surface-variant'}>{m.name}</span>
                <span className="h-2.5 rounded-full bg-surface-container-highest"><span className="block h-full rounded-full bg-primary" style={{ width: `${(m.setsPerWeek / most) * 100}%` }} /></span>
                <span className="text-right font-semibold tabular-nums" title={`Four weeks before: ${m.before}`}>{m.setsPerWeek}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>
      <div className="flex flex-col gap-6">
        <section className="card">
          <h2 className="mb-4">Weight lifted</h2>
          <BarbellChart weeks={data.weeks.slice(-6).map((w, i, all) => ({ volume: w.volume, label: i === all.length - 1 ? 'This week' : new Date(w.endsAt).toLocaleDateString([], { day: 'numeric', month: 'short' }) }))} />
        </section>
        <section className="block-card tone tone-peach">
          <h2 className="mb-4">Time</h2>
          <dl className="grid grid-cols-3 gap-4">
            {([['One set', data.time.set !== null && clock(data.time.set)], ['Rest', data.time.rest !== null && clock(data.time.rest)], ['Workout', data.time.workout !== null && `${data.time.workout} min`]] as const).map(([label, value]) => <div key={label}><dd className="figure !text-4xl">{value || '–'}</dd><dt className="mt-1 text-on-surface-variant">{label}</dt></div>)}
          </dl>
        </section>
      </div>
      <section className="card">
        <h2>Strength</h2>
        <p className="mb-3 mt-1 text-on-surface-variant">An estimate of the most you could lift once, from your best set of the day.</p>
        {data.strength.length ? (
          <ul className="divide-y divide-outline-variant">
            {data.strength.map((lift) => (
              <li key={lift.id} className="flex items-center gap-4 py-2.5">
                <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{lift.name}</span><span className={lift.change >= 0 ? 'text-good' : 'text-tertiary'}>{lift.change > 0 && '+'}{lift.change}%</span></span>
                <Spark values={lift.points.map((p) => p.best)} />
                <span className="w-20 text-right text-lg font-bold tabular-nums">{Math.round(lift.points[lift.points.length - 1].best)} kg</span>
              </li>
            ))}
          </ul>
        ) : <Empty icon="trending_up" title="Do an exercise twice to see a line" />}
      </section>
      <section className="card">
        <h2 className="mb-4">Consistency</h2>
        <div className="flex flex-wrap items-start gap-8">
          <Calendar days={data.days} />
          <dl className="flex gap-8">
            <div><dd className="figure !text-4xl">{data.streak}</dd><dt className="mt-1 text-on-surface-variant">weeks in a row</dt></div>
            <div><dd className="figure !text-4xl">{data.last28Days.done}/{data.last28Days.planned}</dd><dt className="mt-1 text-on-surface-variant">done in 4 weeks</dt></div>
          </dl>
        </div>
        {sides > 0 && (
          <div className="mt-6">
            <div className="mb-1.5 flex justify-between font-medium"><span>Push, {data.balance.push} sets</span><span>Pull, {data.balance.pull} sets</span></div>
            <div className="flex h-3 gap-1"><span className="rounded-full bg-primary" style={{ width: `${(data.balance.push / sides) * 100}%` }} /><span className="flex-1 rounded-full bg-[#ffc892]" /></div>
          </div>
        )}
      </section>
    </div>
  );
};

export default Analysis;
