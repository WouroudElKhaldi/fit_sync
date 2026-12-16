import type { Prisma } from '@fitsync/database';
import { caloriesOf, coverOf, effortOf, kindOf, secondsOfSet, type Kind, type WorkItem } from '@fitsync/shared-types';
import { oneRepMax } from '../analysis/analyse';
import { findRecords } from './records';

const SET = {
  workoutExercise: {
    select: {
      orderIndex: true,
      equipment: { select: { slug: true } },
      exercise: {
        select: {
          id: true, name: true, category: true, move: true, mechanic: true, image: true,
          equipment: { select: { slug: true } },
          muscles: { select: { targetType: true, muscle: { select: { id: true, name: true, map: true } } } },
        },
      },
    },
  },
} satisfies Prisma.WorkoutSetInclude;
type FullSet = Prisma.WorkoutSetGetPayload<{ include: typeof SET }>;

const isDone = (s: { status: string }) => s.status === 'COMPLETED' || s.status === 'MODIFIED';
const repsOf = (s: FullSet) => s.actualReps ?? s.expectedReps;
const weightOf = (s: FullSet) => s.actualWeight ?? s.expectedWeight;
const round = (n: number, digits = 1) => Math.round(n * 10 ** digits) / 10 ** digits;

/** The newest weight and height somebody wrote down. They are often not in the same entry. */
export async function bodyOf(db: Prisma.TransactionClient, userId: string) {
  const [weight, height] = await Promise.all([
    db.biometricLog.findFirst({ where: { userId }, orderBy: { loggedAt: 'desc' }, select: { weight: true } }),
    db.biometricLog.findFirst({ where: { userId, height: { not: null } }, orderBy: { loggedAt: 'desc' }, select: { height: true } }),
  ]);
  return { weight: weight?.weight ?? null, height: height?.height ?? null };
}

/** Volume, calories and points. Sets that were not done are not training. */
export async function scoreWorkout(db: Prisma.TransactionClient, userId: string, all: FullSet[], body: { weight: number | null; height: number | null }) {
  const sets = all.filter(isDone);
  const ids = [...new Set(sets.map((s) => s.workoutExercise.exercise.id))];
  const records = await db.personalRecord.findMany({ where: { userId, exerciseId: { in: ids } }, select: { exerciseId: true, weight: true, reps: true } });
  const best = new Map(records.map((r) => [r.exerciseId, oneRepMax(r.weight, Math.min(r.reps ?? 1, 12))]));
  const items = sets.map((s): WorkItem & { kind: Kind } => {
    const { exercise, equipment } = s.workoutExercise;
    const own = best.get(exercise.id);
    return {
      kind: kindOf(exercise.category), category: exercise.category, move: exercise.move, mechanic: exercise.mechanic, equipment: (equipment ?? exercise.equipment)?.slug,
      seconds: secondsOfSet({ ...s, reps: repsOf(s) }),
      push: own && weightOf(s) ? Math.min(1, oneRepMax(weightOf(s), Math.min(repsOf(s), 12)) / own) : null,
    };
  });
  const kinds: Partial<Record<Kind, number>> = {};
  for (const kind of new Set(items.map((i) => i.kind))) kinds[kind] = effortOf(items.filter((i) => i.kind === kind), body);
  return {
    totalVolume: sets.reduce((sum, s) => sum + (s.expectedSeconds ? 0 : repsOf(s) * weightOf(s)), 0),
    caloriesBurned: caloriesOf(items, body.weight),
    effort: round(Object.values(kinds).reduce((a, b) => a + b, 0)),
    effortKinds: kinds,
  };
}

/** Everything that happens once when a workout is done: the totals, the records, and the post for the followers. */
export async function finishWorkout(db: Prisma.TransactionClient, userId: string, sessionId: string, completedAt: Date, clientNotes?: string) {
  const session = await db.workoutSession.findUniqueOrThrow({
    where: { id: sessionId },
    include: { workoutPlan: { select: { title: true } }, loggedSets: { include: SET, orderBy: { setIndex: 'asc' } } },
  });
  const all = [...session.loggedSets].sort((a, b) => a.workoutExercise.orderIndex - b.workoutExercise.orderIndex || a.setIndex - b.setIndex);
  const body = await bodyOf(db, userId);
  const totals = await scoreWorkout(db, userId, all, body);
  await db.workoutSession.update({ where: { id: sessionId }, data: { completedAt, clientNotes, ...totals } });
  const records = await findRecords(db, userId, all.map((s) => ({ ...s, workoutExercise: { exerciseId: s.workoutExercise.exercise.id } })), completedAt);
  const sets = all.filter(isDone);
  if (!sets.length) return;

  const before = await db.workoutSession.findFirst({
    where: { id: { not: sessionId }, completedAt: { not: null, lt: completedAt }, workoutPlan: { clientId: userId, title: session.workoutPlan.title } },
    orderBy: { completedAt: 'desc' },
    select: { completedAt: true, totalVolume: true },
  });
  const facts = factsOf(session.workoutPlan.title, sets, session.startedAt, completedAt, totals, records, body.weight, before);
  await db.post.create({ data: { userId, sessionId, createdAt: completedAt, facts: facts as unknown as Prisma.InputJsonValue } });
}

export function factsOf(
  title: string, sets: FullSet[], startedAt: Date, completedAt: Date,
  totals: { totalVolume: number; caloriesBurned: number; effort: number },
  records: { exerciseId: string; weight: number; reps: number; before: { weight: number; reps: number | null } | null }[],
  bodyWeight: number | null,
  before: { completedAt: Date | null; totalVolume: number } | null,
) {
  const exercises = new Map<string, FullSet[]>();
  for (const s of sets) exercises.set(s.workoutExercise.exercise.id, [...(exercises.get(s.workoutExercise.exercise.id) ?? []), s]);
  const muscles = new Map<string, { id: string; name: string; map: string[]; sets: number }>();
  for (const s of sets) {
    for (const { targetType, muscle } of s.workoutExercise.exercise.muscles) {
      const entry = muscles.get(muscle.id) ?? { ...muscle, sets: 0 };
      entry.sets += targetType === 'PRIMARY' ? 1 : 0.5;
      muscles.set(muscle.id, entry);
    }
  }
  const lifts = sets
    .filter((s) => !s.expectedSeconds && weightOf(s) > 0 && repsOf(s) > 0 && repsOf(s) <= 12)
    .map((s) => ({ name: s.workoutExercise.exercise.name, weight: weightOf(s), reps: repsOf(s), oneRepMax: round(oneRepMax(weightOf(s), repsOf(s))) }))
    .sort((a, b) => b.oneRepMax - a.oneRepMax);
  const nameOf = new Map(sets.map((s) => [s.workoutExercise.exercise.id, s.workoutExercise.exercise.name]));
  return {
    title,
    minutes: Math.max(1, Math.min(240, Math.round((completedAt.getTime() - startedAt.getTime()) / 60_000))),
    workSec: sets.reduce((n, s) => n + (s.durationSec ?? 0), 0),
    restSec: sets.reduce((n, s) => n + (s.restSec ?? 0), 0),
    volume: Math.round(totals.totalVolume),
    calories: totals.caloriesBurned,
    points: totals.effort,
    sets: sets.length,
    reps: sets.reduce((n, s) => n + (s.expectedSeconds ? 0 : repsOf(s)), 0),
    exercises: [...exercises.values()].map((list) => {
      const top = list.reduce((a, b) => (weightOf(b) > weightOf(a) ? b : a));
      return { name: top.workoutExercise.exercise.name, sets: list.length, reps: top.expectedSeconds ? null : repsOf(top), weight: weightOf(top) || null, seconds: top.expectedSeconds ? (top.durationSec ?? top.expectedSeconds) : null };
    }),
    muscles: [...muscles.values()].sort((a, b) => b.sets - a.sets),
    strongest: lifts[0] ?? null,
    /** Kept on the server unless the person wants to show it: it says something about their weight. */
    relative: lifts[0] && bodyWeight ? round(lifts[0].oneRepMax / bodyWeight, 2) : null,
    records: records.filter((r) => r.before).map((r) => ({ name: nameOf.get(r.exerciseId) ?? '', weight: r.weight, reps: r.reps, before: r.before!.weight })),
    since: before?.totalVolume && before.completedAt ? { at: before.completedAt, volume: round((totals.totalVolume / before.totalVolume - 1) * 100, 0) } : null,
    cover: coverOf(sets.map((s) => ({ image: s.workoutExercise.exercise.image as { url: string; small: string } | null, move: s.workoutExercise.exercise.move, equipment: (s.workoutExercise.equipment ?? s.workoutExercise.exercise.equipment)?.slug }))),
  };
}
export type PostFacts = ReturnType<typeof factsOf>;
export { SET as SET_WITH_EXERCISE };

/** Workouts from before there were points. Only numbers: nothing old is posted. */
export async function scoreOldWorkouts(db: Prisma.TransactionClient) {
  const old = await db.workoutSession.findMany({
    where: { completedAt: { not: null }, effort: 0, loggedSets: { some: { status: { in: ['COMPLETED', 'MODIFIED'] } } } },
    select: { id: true, workoutPlan: { select: { clientId: true } }, loggedSets: { include: SET } },
    take: 5000,
  });
  for (const { id, workoutPlan, loggedSets } of old) {
    const { effort, effortKinds, caloriesBurned } = await scoreWorkout(db, workoutPlan.clientId, loggedSets, await bodyOf(db, workoutPlan.clientId));
    await db.workoutSession.update({ where: { id }, data: { effort, effortKinds, caloriesBurned } });
  }
  return old.length;
}
