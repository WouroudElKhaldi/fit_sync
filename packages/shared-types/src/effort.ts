/**
 * How much work somebody did, in points. Fair means: nobody gets points for who they are.
 *   Lifting counts by how heavy it was compared to your own best, so body weight and age change nothing.
 *   When you carry your own body (running, push-ups) extra weight is extra work, so it counts a little, with a limit.
 *   Age gives no points: it only decides in which group of the leaderboard you are.
 * It is a friendly estimate, not a medical number.
 */
export interface Body { weight?: number | null; height?: number | null }
export interface WorkItem { category: string; move: string | null; mechanic?: string | null; equipment?: string | null; /** Working and resting, in seconds */ seconds: number; /** Weight of the set compared to your own best, 0 to 1 */ push?: number | null }

const MOVES_MET: Record<string, number> = { run: 9, treadmill: 8, 'jump-rope': 11, bike: 7, 'rowing-machine': 7, 'sled-push': 9, 'mountain-climber': 8, jump: 8, 'box-jump': 8, swing: 8, clean: 6.5, 'clean-press': 7, carry: 6 };
/** How much energy a kind of exercise takes, compared to sitting still (MET). */
export const metOf = ({ category, move, mechanic }: Pick<WorkItem, 'category' | 'move' | 'mechanic'>): number =>
  (move && MOVES_MET[move]) || { Cardio: 7, Plyometrics: 8, Stretching: 2.3, Strongman: 6.5, 'Olympic lifts': 6.5, Powerlifting: 6 }[category] || (mechanic === 'isolation' ? 4 : 5);

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const SITS = ['bike', 'rowing-machine'];
/** Do you move your own body here, or only the weight or the machine? */
export const carriesBody = ({ category, move, equipment }: Pick<WorkItem, 'category' | 'move' | 'equipment'>) =>
  category !== 'Stretching' && !(move && SITS.includes(move)) && (['body-only', 'pull-up-bar', 'dip-bars', 'box', 'suspension', 'jump-rope'].includes(equipment ?? '') || ['run', 'treadmill'].includes(move ?? '') || category === 'Plyometrics');
/** 1 up to 1.2: the weight that is moved compared to a usual one for this height. Muscle or fat makes no difference, and nobody goes below 1. */
export const loadFactor = ({ weight, height }: Body): number => (weight && height && height > 100 ? clamp(1 + (weight / (24 * (height / 100) ** 2) - 1) * 0.5, 1, 1.2) : 1);

export function caloriesOf(items: WorkItem[], weight?: number | null): number {
  return Math.round(items.reduce((sum, item) => sum + (metOf(item) * (weight || 70) * item.seconds) / 3600, 0));
}
/** An hour of normal lifting is about 60 points. */
export function effortOf(items: WorkItem[], body: Body): number {
  return Math.round(items.reduce((sum, item) => {
    const base = (metOf(item) * item.seconds) / 300;
    return sum + base * (carriesBody(item) ? loadFactor(body) : item.push ? clamp(0.6 + item.push * 0.6, 0.8, 1.2) : 1);
  }, 0) * 10) / 10;
}

/** The time a set really took. Without a stopwatch it is guessed; a long phone call between two sets does not count. */
export const secondsOfSet = (set: { durationSec?: number | null; restSec?: number | null; expectedSeconds?: number | null; reps: number }) =>
  Math.min(set.durationSec || set.expectedSeconds || set.reps * 4, 4 * 3600) + Math.min(set.restSec ?? 75, 180);

/** Minors are not on the leaderboard of everyone, so there is no group for them. */
export const AGE_GROUPS = [
  { id: '18-24', name: '18 to 24', from: 18, to: 24 },
  { id: '25-34', name: '25 to 34', from: 25, to: 34 },
  { id: '35-44', name: '35 to 44', from: 35, to: 44 },
  { id: '45-54', name: '45 to 54', from: 45, to: 54 },
  { id: '55-plus', name: '55 and older', from: 55, to: 120 },
] as const;

export type ChallengeGoal = 'MOST_REPS' | 'HEAVIEST' | 'FASTEST' | 'LONGEST';
export const GOALS: Record<ChallengeGoal, { name: string; about: string }> = {
  MOST_REPS: { name: 'Most reps', about: 'As many as you can in one go' },
  HEAVIEST: { name: 'Heaviest', about: 'The most weight, at least once' },
  FASTEST: { name: 'Fastest', about: 'A fixed number of reps, against the clock' },
  LONGEST: { name: 'Longest', about: 'Hold it or keep going as long as you can' },
};
/**
 * A higher score wins. With `fair`, size is taken out of it: a lift is divided by body weight to the power of two thirds,
 * the usual way to compare small and big lifters without favouring either. Age never changes the score.
 */
export function challengeScore(goal: ChallengeGoal, result: { reps: number; weight: number; seconds: number }, body: Body, options: { fair: boolean; target?: number | null; ownBody: boolean }): number {
  const target = options.target ?? 1;
  const plain = { MOST_REPS: result.reps * (result.weight || 1), HEAVIEST: result.reps > 0 ? result.weight * (1 + (result.reps - 1) / 30) : 0, FASTEST: result.seconds > 0 && result.reps >= target ? (target / result.seconds) * 1000 * (result.weight || 1) : 0, LONGEST: result.seconds }[goal];
  const lifted = goal === 'HEAVIEST' || (goal !== 'LONGEST' && result.weight > 0);
  const size = !options.fair ? 1 : lifted && !options.ownBody ? (70 / (body.weight || 70)) ** (2 / 3) : options.ownBody ? loadFactor(body) : 1;
  return Math.round(plain * size * 100) / 100;
}

// ─── The squares ─────────────────────────────────────────
/** One finished workout, as the server sends it */
export interface DayFact { at: string | Date; sets: number; exercises: string[]; /** Sets for each muscle that did the main work */ muscles: Record<string, number> }
export interface Day { key: string; sets: number; exercises: number; muscles: Record<string, number>; /** 0 nothing, 4 a big day */ level: 0 | 1 | 2 | 3 | 4 }
export const dayKey = (at: string | Date) => {
  const d = new Date(at);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
/** Workouts of the same day together, on the calendar of the person who looks. More sets, exercises and muscles make a brighter day. */
export function daysOf(facts: DayFact[]): Map<string, Day> {
  const found = new Map<string, { sets: number; exercises: Set<string>; muscles: Record<string, number> }>();
  for (const fact of facts) {
    const day = found.get(dayKey(fact.at)) ?? { sets: 0, exercises: new Set<string>(), muscles: {} };
    day.sets += fact.sets;
    fact.exercises.forEach((id) => day.exercises.add(id));
    for (const [id, sets] of Object.entries(fact.muscles)) day.muscles[id] = (day.muscles[id] ?? 0) + sets;
    found.set(dayKey(fact.at), day);
  }
  const score = (d: { sets: number; exercises: Set<string>; muscles: object }) => d.sets + d.exercises.size * 1.5 + Object.keys(d.muscles).length * 1.5;
  // Compared to your own biggest day, but a first tiny workout is not a big day yet.
  const top = Math.max(24, ...[...found.values()].map(score));
  return new Map([...found].map(([key, d]) => [key, { key, sets: d.sets, exercises: d.exercises.size, muscles: d.muscles, level: (d.sets ? clamp(Math.ceil((score(d) / top) * 4), 1, 4) : 0) as Day['level'] }]));
}
/** Nothing, then four steps. On a dark page more is lighter, on a light page more is deeper. */
export const STEP_COLORS = {
  dark: ['rgba(255,255,255,0.12)', '#6a4fd0', '#9078f0', '#bba8ff', '#f0eaff'],
  light: ['rgba(96,74,170,0.12)', '#d3c5f7', '#a78bec', '#7650d8', '#40208f'],
} as const;
/** Only the part of each workout that trained one muscle. */
export const onlyMuscle = (facts: DayFact[], id: string, trains: (exerciseId: string) => boolean): DayFact[] =>
  facts.flatMap((f) => (f.muscles[id] ? [{ ...f, sets: Math.ceil(f.muscles[id]), exercises: f.exercises.filter(trains), muscles: { [id]: f.muscles[id] } }] : []));
/** The last weeks as columns from Monday to Sunday. The last column is this week. */
export function weeksBack(count: number, now = new Date()): Date[][] {
  return Array.from({ length: count }, (_, week) => Array.from({ length: 7 }, (_, day) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7) - (count - 1 - week) * 7 + day, 12)));
}
/** The same five steps for the muscles on the body map. */
export const levelsOf = (sets: Record<string, number>): Record<string, 0 | 1 | 2 | 3 | 4> => {
  const top = Math.max(1, ...Object.values(sets));
  return Object.fromEntries(Object.entries(sets).map(([id, n]) => [id, (n > 0 ? clamp(Math.ceil((n / top) * 4), 1, 4) : 0) as 0 | 1 | 2 | 3 | 4]));
};

export const KINDS = { lifting: 'Lifting', cardio: 'Cardio', stretching: 'Stretching' } as const;
export type Kind = keyof typeof KINDS;
export const kindOf = (category: string): Kind => (category === 'Cardio' || category === 'Plyometrics' ? 'cardio' : category === 'Stretching' ? 'stretching' : 'lifting');
