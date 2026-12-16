/** The numbers behind the progress pages. No database in here, so it is easy to test. */
export interface SetFact {
  done: boolean;
  timed: boolean;
  reps: number;
  weight: number;
  durationSec: number | null;
  restSec: number | null;
}
export interface Filter {
  /** How many days back the muscles, the balance and the averages look */
  days?: number;
}
export interface SessionFact {
  startedAt: Date;
  completedAt: Date;
  exercises: { id: string; name: string; force: string | null; primary: string[]; secondary: string[]; sets: SetFact[] }[];
}
export interface MuscleInfo {
  id: string;
  name: string;
}

const DAY = 86_400_000;
const WEEKS = 12;
const round = (value: number, digits = 1) => Math.round(value * 10 ** digits) / 10 ** digits;
const average = (values: number[]) => (values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : null);

/** What you could probably lift once (Epley). Only honest for sets of 12 or fewer. */
export const oneRepMax = (weight: number, reps: number) => (reps === 1 ? weight : weight * (1 + reps / 30));

export function analyse(sessions: SessionFact[], muscles: MuscleInfo[], plannedInPeriod: number, now = new Date(), { days: period = 28 }: Filter = {}) {
  const PERIOD = period * DAY;
  const end = now.getTime();
  const done = sessions
    .map((s) => ({ ...s, at: s.completedAt.getTime(), exercises: s.exercises.map((e) => ({ ...e, sets: e.sets.filter((x) => x.done) })).filter((e) => e.sets.length) }))
    .sort((a, b) => a.at - b.at);
  const volumeOf = (s: (typeof done)[number]) => s.exercises.reduce((sum, e) => sum + e.sets.reduce((v, x) => v + (x.timed ? 0 : x.reps * x.weight), 0), 0);
  const minutesOf = (s: SessionFact) => Math.min(240, (s.completedAt.getTime() - s.startedAt.getTime()) / 60_000);

  const weeks = Array.from({ length: WEEKS }, (_, i) => {
    const to = end - (WEEKS - 1 - i) * 7 * DAY;
    const inWeek = done.filter((s) => s.at > to - 7 * DAY && s.at <= to);
    return {
      endsAt: new Date(to),
      sessions: inWeek.length,
      sets: inWeek.reduce((n, s) => n + s.exercises.reduce((m, e) => m + e.sets.length, 0), 0),
      volume: Math.round(inWeek.reduce((n, s) => n + volumeOf(s), 0)),
      minutes: Math.round(inWeek.reduce((n, s) => n + minutesOf(s), 0)),
    };
  });
  let streak = 0;
  // This week may still be empty without breaking the streak.
  for (let i = WEEKS - 1; i >= 0; i--) {
    if (weeks[i].sessions) streak++;
    else if (i < WEEKS - 1) break;
  }

  // A muscle that helps counts for half a set.
  const setsFor = (from: number, to: number) => {
    const count = new Map<string, number>();
    for (const s of done.filter((x) => x.at > from && x.at <= to)) {
      for (const e of s.exercises) {
        for (const id of e.primary) count.set(id, (count.get(id) ?? 0) + e.sets.length);
        for (const id of e.secondary) count.set(id, (count.get(id) ?? 0) + e.sets.length / 2);
      }
    }
    return count;
  };
  const recent = setsFor(end - PERIOD, end);
  const before = setsFor(end - 2 * PERIOD, end - PERIOD);
  const perMuscle = muscles
    .map((m) => ({ id: m.id, name: m.name, sets: round(recent.get(m.id) ?? 0), setsPerWeek: round((recent.get(m.id) ?? 0) / (period / 7)), before: round((before.get(m.id) ?? 0) / (period / 7)) }))
    .sort((a, b) => b.setsPerWeek - a.setsPerWeek);

  const lately = done.filter((s) => s.at > end - PERIOD);
  const sets = lately.flatMap((s) => s.exercises.flatMap((e) => e.sets.map((x) => ({ ...x, force: e.force }))));
  const balance = { push: sets.filter((x) => x.force === 'push').length, pull: sets.filter((x) => x.force === 'pull').length };
  const working = sets.flatMap((x) => (x.durationSec ? [x.durationSec] : []));
  const resting = sets.flatMap((x) => (x.restSec ? [x.restSec] : []));

  const lifts = new Map<string, { id: string; name: string; points: { at: Date; best: number; weight: number; reps: number }[] }>();
  for (const s of done) {
    for (const e of s.exercises) {
      const tops = e.sets.filter((x) => !x.timed && x.weight > 0 && x.reps > 0 && x.reps <= 12).map((x) => ({ at: s.completedAt, best: oneRepMax(x.weight, x.reps), weight: x.weight, reps: x.reps }));
      if (!tops.length) continue;
      const lift = lifts.get(e.id) ?? { id: e.id, name: e.name, points: [] };
      lift.points.push(tops.reduce((a, b) => (b.best > a.best ? b : a)));
      lifts.set(e.id, lift);
    }
  }
  const strength = [...lifts.values()]
    .filter((l) => l.points.length > 1)
    .sort((a, b) => b.points.length - a.points.length)
    .slice(0, 8)
    .map((l) => ({ ...l, points: l.points.slice(-20).map((p) => ({ ...p, best: round(p.best) })), change: round((l.points.at(-1)!.best / l.points[0].best - 1) * 100) }));

  return {
    weeks,
    streak,
    total: { sessions: done.length, volume: Math.round(done.reduce((n, s) => n + volumeOf(s), 0)), minutes: Math.round(done.reduce((n, s) => n + minutesOf(s), 0)) },
    period,
    inPeriod: { done: lately.length, planned: Math.max(plannedInPeriod, lately.length) },
    days: done
      .filter((s) => s.at > end - 371 * DAY && s.exercises.length)
      .map((s) => ({
        at: s.completedAt,
        sets: s.exercises.reduce((n, e) => n + e.sets.length, 0),
        exercises: s.exercises.map((e) => e.id),
        muscles: s.exercises.reduce<Record<string, number>>((all, e) => {
          for (const id of e.primary) all[id] = (all[id] ?? 0) + e.sets.length;
          for (const id of e.secondary) all[id] = (all[id] ?? 0) + e.sets.length / 2;
          return all;
        }, {}),
      })),
    muscles: perMuscle,
    balance,
    time: { set: average(working), rest: average(resting), workout: average(lately.map(minutesOf)) },
    strength,
    advice: adviceFrom(perMuscle, balance, lately.length, strength, period),
  };
}

// Muscles most people want to train every week. The neck or the forearms are a choice.
const MAIN = ['Chest', 'Lats', 'Shoulders', 'Quads', 'Hamstrings', 'Glutes', 'Abs'];

function adviceFrom(muscles: { name: string; setsPerWeek: number }[], balance: { push: number; pull: number }, sessions: number, strength: { name: string; change: number }[], days: number): string[] {
  if (sessions < 2) return ['Finish a few more workouts and this page starts to find patterns.'];
  const advice: string[] = [];
  const best = [...strength].sort((a, b) => b.change - a.change)[0];
  if (best && best.change >= 3) advice.push(`${best.name} is going up: about ${Math.round(best.change)}% stronger than at the start.`);
  const missing = MAIN.filter((name) => (muscles.find((m) => m.name === name)?.setsPerWeek ?? 0) === 0);
  if (missing.length) advice.push(`Nothing for ${missing.slice(0, 3).join(', ').toLowerCase()} in ${days === 28 ? 'four weeks' : days === 7 ? 'a week' : `${days} days`}. Two or three sets a week already count.`);
  if (balance.push > balance.pull * 1.6 && balance.push > 8) advice.push(`More pushing than pulling (${balance.push} sets against ${balance.pull}). A row or pulldown keeps the shoulders happy.`);
  if (balance.pull > balance.push * 1.6 && balance.pull > 8) advice.push(`More pulling than pushing (${balance.pull} sets against ${balance.push}). Add a press.`);
  const most = muscles[0];
  if (most && most.setsPerWeek > 22) advice.push(`${most.name} gets ${most.setsPerWeek} sets a week. That is a lot: watch the recovery.`);
  return advice.slice(0, 3);
}
