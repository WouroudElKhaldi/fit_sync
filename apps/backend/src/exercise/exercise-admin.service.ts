import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { prisma, Prisma } from '@fitsync/database';
import { ExerciseSchema } from '@fitsync/shared-types';
import { parse } from '../common/validate';

const WITH_DETAILS = {
  equipment: true,
  muscles: { include: { muscle: true } },
} satisfies Prisma.ExerciseInclude;

/** Database refusals, said in a way the admin can act on. */
const explain = (error: unknown): never => {
  const code =
    error instanceof Prisma.PrismaClientKnownRequestError ? error.code : '';
  if (code === 'P2002') {
    throw new ConflictException('An exercise with this name already exists');
  }
  if (code === 'P2025') throw new NotFoundException('Exercise not found');
  throw error;
};

@Injectable()
export class ExerciseAdminService {
  async createExercise(payload: unknown) {
    const data = parse(ExerciseSchema, payload);
    return prisma.exercise
      .create({ data, include: WITH_DETAILS })
      .catch(explain);
  }

  async updateExercise(id: string, payload: unknown) {
    const data = parse(ExerciseSchema.partial(), payload);
    return prisma.exercise
      .update({ where: { id }, data, include: WITH_DETAILS })
      .catch(explain);
  }

  async deleteExercise(id: string) {
    const used = await prisma.workoutExercise.count({
      where: { exerciseId: id },
    });
    if (used) {
      throw new ConflictException(
        'This exercise is part of a workout, so it cannot be deleted',
      );
    }
    await prisma.exercise.delete({ where: { id } }).catch(explain);
    return { message: 'Exercise deleted', success: true };
  }

  // ─── Muscle Target Mappings ───────────────────────────────────────────────

  async addMuscleTarget(
    exerciseId: string,
    muscleId: string,
    targetType: 'PRIMARY' | 'SECONDARY',
  ) {
    const [exercise, muscle] = await Promise.all([
      prisma.exercise.findUnique({ where: { id: exerciseId } }),
      prisma.muscle.findUnique({ where: { id: muscleId } }),
    ]);
    if (!exercise) throw new NotFoundException('Exercise not found');
    if (!muscle) throw new NotFoundException('Muscle not found');

    const existing = await prisma.exerciseMuscle.findUnique({
      where: { exerciseId_muscleId: { exerciseId, muscleId } },
    });
    if (existing) {
      throw new ConflictException(
        'This muscle mapping already exists for this exercise',
      );
    }

    return prisma.exerciseMuscle.create({
      data: { exerciseId, muscleId, targetType: targetType as any },
      include: { muscle: true },
    });
  }

  async removeMuscleTarget(exerciseId: string, muscleId: string) {
    const mapping = await prisma.exerciseMuscle.findUnique({
      where: { exerciseId_muscleId: { exerciseId, muscleId } },
    });
    if (!mapping) throw new NotFoundException('Muscle mapping not found');
    await prisma.exerciseMuscle.delete({
      where: { exerciseId_muscleId: { exerciseId, muscleId } },
    });
    return { message: 'Muscle target mapping removed', success: true };
  }

  async updateMuscleTargetType(
    exerciseId: string,
    muscleId: string,
    targetType: 'PRIMARY' | 'SECONDARY',
  ) {
    const mapping = await prisma.exerciseMuscle.findUnique({
      where: { exerciseId_muscleId: { exerciseId, muscleId } },
    });
    if (!mapping) throw new NotFoundException('Muscle mapping not found');
    return prisma.exerciseMuscle.update({
      where: { exerciseId_muscleId: { exerciseId, muscleId } },
      data: { targetType: targetType as any },
      include: { muscle: true },
    });
  }
}
