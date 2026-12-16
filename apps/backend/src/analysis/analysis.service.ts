import { Injectable } from '@nestjs/common';
import { prisma } from '@fitsync/database';
import { kindOf, type Kind } from '@fitsync/shared-types';
import { analyse } from './analyse';

const DAY = 86_400_000;

@Injectable()
export class AnalysisService {
  async analyse(userId: string, filter: { days?: number; kind?: Kind } = {}) {
    const days = filter.days ?? 28;
    const now = new Date();
    const [sessions, muscles, planned] = await Promise.all([
      prisma.workoutSession.findMany({
        where: { workoutPlan: { clientId: userId }, completedAt: { not: null, gt: new Date(now.getTime() - 371 * DAY) } },
        select: {
          startedAt: true,
          completedAt: true,
          loggedSets: {
            orderBy: { setIndex: 'asc' },
            select: {
              status: true,
              expectedReps: true,
              expectedWeight: true,
              expectedSeconds: true,
              actualReps: true,
              actualWeight: true,
              durationSec: true,
              restSec: true,
              workoutExercise: { select: { exercise: { select: { id: true, name: true, category: true, force: true, muscles: true } } } },
            },
          },
        },
      }),
      prisma.muscle.findMany({ where: { slug: { not: null } }, select: { id: true, name: true } }),
      prisma.workoutPlan.count({ where: { clientId: userId, scheduledDate: { gt: new Date(now.getTime() - days * DAY), lte: now } } }),
    ]);

    return analyse(
      sessions.flatMap((s) => {
        const exercises = new Map<string, Parameters<typeof analyse>[0][number]['exercises'][number]>();
        for (const set of s.loggedSets) {
          const { exercise } = set.workoutExercise;
          if (filter.kind && kindOf(exercise.category) !== filter.kind) continue;
          const entry = exercises.get(exercise.id) ?? {
            id: exercise.id,
            name: exercise.name,
            force: exercise.force,
            primary: exercise.muscles.filter((m) => m.targetType === 'PRIMARY').map((m) => m.muscleId),
            secondary: exercise.muscles.filter((m) => m.targetType === 'SECONDARY').map((m) => m.muscleId),
            sets: [],
          };
          entry.sets.push({
            done: set.status === 'COMPLETED' || set.status === 'MODIFIED',
            timed: !!set.expectedSeconds,
            reps: set.actualReps ?? set.expectedReps,
            weight: set.actualWeight ?? set.expectedWeight,
            durationSec: set.durationSec,
            restSec: set.restSec,
          });
          exercises.set(exercise.id, entry);
        }
        if (filter.kind && !exercises.size) return [];
        return [{ startedAt: s.startedAt, completedAt: s.completedAt!, exercises: [...exercises.values()] }];
      }),
      muscles,
      planned,
      now,
      { days },
    );
  }
}
