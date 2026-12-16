import type { Prisma } from '@fitsync/database';

interface DoneSet {
  status: string;
  expectedSeconds: number | null;
  expectedReps: number;
  expectedWeight: number;
  actualReps: number | null;
  actualWeight: number | null;
  workoutExercise: { exerciseId: string };
}

/** The heaviest set of each exercise becomes a record when it beats the old one. Returns the new ones, with what they beat. */
export async function findRecords(
  db: Pick<Prisma.TransactionClient, 'personalRecord'>,
  userId: string,
  sets: DoneSet[],
  achievedAt: Date,
) {
  const best = new Map<string, { weight: number; reps: number }>();
  for (const set of sets) {
    if (set.expectedSeconds || !['COMPLETED', 'MODIFIED'].includes(set.status)) continue;
    const weight = set.actualWeight ?? set.expectedWeight;
    const reps = set.actualReps ?? set.expectedReps;
    const now = best.get(set.workoutExercise.exerciseId);
    if (weight > 0 && reps > 0 && (!now || weight > now.weight || (weight === now.weight && reps > now.reps))) {
      best.set(set.workoutExercise.exerciseId, { weight, reps });
    }
  }
  const broken: { exerciseId: string; weight: number; reps: number; before: { weight: number; reps: number | null } | null }[] = [];
  if (!best.size) return broken;
  const old = await db.personalRecord.findMany({
    where: { userId, exerciseId: { in: [...best.keys()] } },
  });
  for (const [exerciseId, { weight, reps }] of best) {
    const before = old.find((r) => r.exerciseId === exerciseId);
    if (before && (before.weight > weight || (before.weight === weight && (before.reps ?? 0) >= reps))) continue;
    await db.personalRecord.upsert({
      where: { userId_exerciseId: { userId, exerciseId } },
      update: { weight, reps, achievedAt },
      create: { userId, exerciseId, weight, reps, achievedAt },
    });
    broken.push({ exerciseId, weight, reps, before: before ? { weight: before.weight, reps: before.reps } : null });
  }
  return broken;
}
