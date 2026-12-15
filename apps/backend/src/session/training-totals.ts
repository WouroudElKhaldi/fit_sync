interface LoggedSet {
  status: string;
  expectedReps: number;
  expectedWeight: number;
  actualReps: number | null;
  actualWeight: number | null;
  expectedSeconds?: number | null;
}

const KCAL_PER_HOUR = 350; // Rough average for lifting, resting included.
const MAX_HOURS = 4; // A session left open overnight is not a 14 hour workout.

/** Only sets that were really done count. A set left untouched is not training. */
export function trainingTotals(sets: LoggedSet[], start: Date, end: Date) {
  const done = sets.filter(
    (s) => s.status === 'COMPLETED' || s.status === 'MODIFIED',
  );
  const lifted = done.filter((s) => !s.expectedSeconds); // A plank has no tonnes.
  const totalVolume = lifted.reduce(
    (sum, s) =>
      sum +
      (s.actualWeight ?? s.expectedWeight) * (s.actualReps ?? s.expectedReps),
    0,
  );
  const hours = Math.min((end.getTime() - start.getTime()) / 3_600_000, MAX_HOURS);
  return {
    totalVolume,
    caloriesBurned: done.length ? Math.round(hours * KCAL_PER_HOUR) : 0,
  };
}
