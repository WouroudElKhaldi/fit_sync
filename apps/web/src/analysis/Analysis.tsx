import { daysOf, KINDS, levelsOf, onlyMuscle, type DayFact, type Kind } from '@fitsync/shared-types';
import React, { useMemo, useState } from 'react';
import BarbellChart from '../components/BarbellChart';
import { Empty, Loading, Problem } from '../components/Page';
import BodyMap from '../library/BodyMap';
import { useLibrary } from '../library/useLibrary';
import { clock } from '../lib/format';
import { useApi } from '../lib/useApi';
import Squares, { Scale } from './Squares';

export interface AnalysisData {
  weeks: { endsAt: string; sessions: number; sets: number; volume: number; minutes: number }[];
  streak: number;
  total: { sessions: number; volume: number; minutes: number };
  inPeriod: { done: number; planned: number };
  days: DayFact[];
  muscles: { id: string; name: string; sets: number; setsPerWeek: number; before: number }[];
  balance: { push: number; pull: number };
  time: { set: number | null; rest: number | null; workout: number | null };
  strength: { id: string; name: string; change: number; points: { at: string; best: number; weight: number; reps: number }[] }[];
  advice: string[];
}
const PERIODS: [days: number, label: string, text: string][] = [[7, 'Week', 'the last 7 days'], [28, '4 weeks', 'the last four weeks'], [84, '12 weeks', 'the last twelve weeks'], [365, 'Year', 'this year']];

const Spark: React.FC<{ values: number[] }> = ({ values }) => {
  const [low, high] = [Math.min(...values), Math.max(...values)];
  const points = values.map((v, i) => `${(i / Math.max(1, values.length - 1)) * 116 + 2},${36 - ((v - low) / (high - low || 1)) * 32}`);
  return <svg viewBox="0 0 120 38" className="h-10 w-32 shrink-0" aria-hidden><polyline points={points.join(' ')} fill="none" stroke="var(--color-primary)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" /></svg>;
};

const Analysis: React.FC<{ userId: string }> = ({ userId }) => {
  const [period, setPeriod] = useState(28);
  const [kind, setKind] = useState<Kind | ''>('');
  const [muscle, setMuscle] = useState('');
  const [chosen, setChosen] = useState<string | null>(null);
  const answer = useApi<AnalysisData>(`/analysis/${userId}?days=${period}${kind && `&kind=${kind}`}`);
  const [last, setLast] = useState<AnalysisData | null>(null);
  if (answer.data && answer.data !== last) setLast(answer.data);
  const { library } = useLibrary();
  // While another filter loads the old numbers stay, so the page does not jump.
  const data = answer.data ?? last;
  const trains = useMemo(() => new Map(library?.exercises.map((e) => [e.id, [...e.primary, ...e.secondary]])), [library]);
  const days = useMemo(() => daysOf(muscle ? onlyMuscle(data?.days ?? [], muscle, (id) => !!trains.get(id)?.includes(muscle)) : (data?.days ?? [])), [data, muscle, trains]);
  if (answer.error && !data) return <Problem message={answer.error} onRetry={answer.reload} />;
  if (!data || !library) return <Loading />;
  if (!data.total.sessions && !kind) return <div className="card"><Empty icon="query_stats" title="Nothing to analyse yet">The numbers start with the first finished workout.</Empty></div>;

  const nameOf = (id: string) => data.muscles.find((m) => m.id === id)?.name ?? '';
  // The muscles of one day, or of the whole period.
  const sets: Record<string, number> = chosen ? (days.get(chosen)?.muscles ?? {}) : Object.fromEntries(data.muscles.filter((m) => m.sets > 0 && (!muscle || m.id === muscle)).map((m) => [m.id, m.sets]));
  const steps = levelsOf(muscle && !chosen ? Object.fromEntries(data.muscles.map((m) => [m.id, m.sets])) : sets);
  const levels: Record<string, number> = {};
  for (const id of Object.keys(sets)) for (const part of library.muscles.find((x) => x.id === id)?.map ?? []) levels[part] = Math.max(levels[part] ?? 0, steps[id] ?? 0);
  const ranked = Object.entries(sets).sort((a, b) => b[1] - a[1]);
  const most = Math.max(1, ...ranked.map(([, n]) => n));
  const span = PERIODS.find(([n]) => n === period)![2];
  const lifts = data.strength.filter((lift) => !muscle || trains.get(lift.id)?.includes(muscle));
  const sides = data.balance.push + data.balance.pull;

  return (
    <div className={`grid grid-cols-1 gap-6 transition-opacity xl:grid-cols-2 ${answer.data ? '' : 'opacity-60'}`}>
      <section className="card xl:col-span-2">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
          <h2>Consistency</h2>
          <dl className="flex flex-wrap gap-x-8 gap-y-2">
            {([[data.streak, data.streak === 1 ? 'week' : 'weeks in a row'], [`${data.inPeriod.done}/${data.inPeriod.planned}`, `done in ${span}`], [data.total.sessions, 'workouts this year']] as const).map(([value, label]) => <div key={label} className="flex items-baseline gap-2"><dd className="figure !text-3xl">{value}</dd><dt className="text-on-surface-variant">{label}</dt></div>)}
          </dl>
        </div>
        <Squares days={days} chosen={chosen} onChoose={setChosen} />
      </section>
      <div className="flex flex-wrap items-center gap-2 xl:col-span-2">
        {PERIODS.map(([value, label]) => <button key={value} type="button" aria-pressed={period === value} className="choice" onClick={() => { setPeriod(value); setChosen(null); }}>{label}</button>)}
        <span className="mx-1 h-6 w-px bg-outline-variant" aria-hidden />
        {(Object.keys(KINDS) as Kind[]).map((value) => <button key={value} type="button" aria-pressed={kind === value} className="choice" onClick={() => { setKind(kind === value ? '' : value); setChosen(null); }}>{KINDS[value]}</button>)}
        <select aria-label="Muscle" className="field !w-auto" value={muscle} onChange={(e) => { setMuscle(e.target.value); setChosen(null); }}>
          <option value="">All muscles</option>
          {[...data.muscles].sort((a, b) => a.name.localeCompare(b.name)).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
        </select>
      </div>
      <section className="block-card tone tone-lilac xl:col-span-2">
        <h2 className="mb-3">What stands out</h2>
        <ul className="grid gap-3 md:grid-cols-3">{data.advice.length ? data.advice.map((text) => <li key={text} className="rounded-lg bg-surface-container-high p-4 font-medium">{text}</li>) : <li>Well balanced. Keep going.</li>}</ul>
      </section>
      <section className="card">
        <div className="flex flex-wrap items-center justify-between gap-2"><h2>{chosen ? `Muscles on ${new Date(`${chosen}T12:00`).toLocaleDateString([], { day: 'numeric', month: 'long' })}` : 'Muscles'}</h2>{chosen ? <button type="button" className="font-semibold text-primary hover:underline" onClick={() => setChosen(null)}>Show all</button> : <Scale />}</div>
        <p className="mb-4 mt-1 text-on-surface-variant">Sets {chosen ? 'on this day' : `in ${span}`}. Helping muscles count half.</p>
        <div className="grid items-center gap-6 sm:grid-cols-[auto_1fr] xl:grid-cols-1">
          <BodyMap levels={levels} label={ranked.length ? `Most trained: ${ranked.slice(0, 3).map(([id]) => nameOf(id)).join(', ')}` : 'Nothing trained'} className="h-80" />
          {ranked.length ? (
            <ul className="grid gap-x-8 gap-y-2 xl:grid-cols-2">
              {ranked.slice(0, 14).map(([id, n]) => (
                <li key={id} className="grid grid-cols-[6.5rem_1fr_2.5rem] items-center gap-2">
                  <span>{nameOf(id)}</span>
                  <span className="h-2.5 rounded-full bg-surface-container-highest"><span className="block h-full rounded-full transition-[width] duration-500" style={{ width: `${(n / most) * 100}%`, background: `var(--step-${steps[id] ?? 0})` }} /></span>
                  <span className="text-right font-semibold tabular-nums">{n}</span>
                </li>
              ))}
            </ul>
          ) : <p className="text-center text-on-surface-variant">{chosen ? 'No training on this day.' : `Nothing in ${span}.`}</p>}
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
        <section className="card">
          <h2 className="mb-4">Push and pull</h2>
          {sides > 0 ? (
            <>
              <div className="mb-1.5 flex justify-between font-medium"><span>Push, {data.balance.push} sets</span><span>Pull, {data.balance.pull} sets</span></div>
              <div className="flex h-3 gap-1"><span className="rounded-full bg-primary" style={{ width: `${(data.balance.push / sides) * 100}%` }} /><span className="flex-1 rounded-full bg-[#ffc892]" /></div>
            </>
          ) : <p className="text-on-surface-variant">Nothing in {span}.</p>}
        </section>
      </div>
      <section className="card xl:col-span-2">
        <h2>Strength</h2>
        <p className="mb-3 mt-1 text-on-surface-variant">An estimate of the most you could lift once, from your best set of the day.</p>
        {lifts.length ? (
          <ul className="grid gap-x-12 xl:grid-cols-2">
            {lifts.map((lift) => (
              <li key={lift.id} className="flex items-center gap-4 border-t border-outline-variant py-2.5">
                <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{lift.name}</span><span className={lift.change >= 0 ? 'text-good' : 'text-tertiary'}>{lift.change > 0 && '+'}{lift.change}%</span></span>
                <Spark values={lift.points.map((p) => p.best)} />
                <span className="w-20 text-right text-lg font-bold tabular-nums">{Math.round(lift.points[lift.points.length - 1].best)} kg</span>
              </li>
            ))}
          </ul>
        ) : <Empty icon="trending_up" title="Do an exercise twice to see a line" />}
      </section>
    </div>
  );
};

export default Analysis;
