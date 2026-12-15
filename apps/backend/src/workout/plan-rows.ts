import type { Prisma } from '@fitsync/database';
import type { CreateWorkoutPlanDto } from '@fitsync/shared-types';

export const exerciseRows = (
  exercises: CreateWorkoutPlanDto['exercises'],
): Prisma.WorkoutExerciseUncheckedCreateWithoutWorkoutPlanInput[] =>
  exercises.map(({ sets, ...exercise }) => ({
    ...exercise,
    sets: { create: sets },
  }));
