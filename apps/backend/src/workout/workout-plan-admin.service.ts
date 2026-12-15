import { ConflictException, Injectable } from '@nestjs/common';
import { prisma } from '@fitsync/database';
import {
  PlanExerciseSchema,
  PlanSetSchema,
  UpdateWorkoutPlanDto,
  UpdateWorkoutPlanSchema,
} from '@fitsync/shared-types';
import { parse } from '../common/validate';
import { exerciseRows } from './plan-rows';

/** Changes inside a plan. The controller has already checked that the caller may change it. */
@Injectable()
export class WorkoutPlanAdminService {
  parseChanges(payload: unknown): UpdateWorkoutPlanDto {
    return parse(UpdateWorkoutPlanSchema, payload);
  }

  async updatePlan(planId: string, changes: UpdateWorkoutPlanDto) {
    const { exercises, scheduledDate, ...fields } = changes;
    return prisma.$transaction(async (tx) => {
      if (exercises) {
        await this.refuseIfStarted(planId);
        await tx.workoutExercise.deleteMany({
          where: { workoutPlanId: planId },
        });
      }
      return tx.workoutPlan.update({
        where: { id: planId },
        data: {
          ...fields,
          scheduledDate: scheduledDate && new Date(scheduledDate),
          exercises: exercises && { create: exerciseRows(exercises) },
        },
        include: { exercises: { include: { sets: true, exercise: true } } },
      });
    });
  }

  async deletePlan(planId: string) {
    await prisma.workoutPlan.delete({ where: { id: planId } });
    return { message: 'Workout plan deleted', success: true };
  }

  async addExerciseToPlan(workoutPlanId: string, payload: unknown) {
    await this.refuseIfStarted(workoutPlanId);
    const { sets: _sets, ...data } = parse(
      PlanExerciseSchema.partial({ sets: true }),
      payload,
    );
    return prisma.workoutExercise.create({
      data: { workoutPlanId, ...data },
      include: { exercise: true, sets: true },
    });
  }

  updateWorkoutExercise(id: string, payload: unknown) {
    return prisma.workoutExercise.update({
      where: { id },
      data: parse(
        PlanExerciseSchema.omit({ sets: true, exerciseId: true }).partial(),
        payload,
      ),
      include: { exercise: true, sets: true },
    });
  }

  async removeExerciseFromPlan(id: string) {
    const { workoutPlanId } = await prisma.workoutExercise.findUniqueOrThrow({
      where: { id },
    });
    await this.refuseIfStarted(workoutPlanId);
    await prisma.workoutExercise.delete({ where: { id } });
    return { message: 'Exercise removed', success: true };
  }

  async addSetToExercise(workoutExerciseId: string, payload: unknown) {
    const { workoutPlanId } = await prisma.workoutExercise.findUniqueOrThrow({
      where: { id: workoutExerciseId },
    });
    await this.refuseIfStarted(workoutPlanId);
    return prisma.workoutSet.create({
      data: { workoutExerciseId, ...parse(PlanSetSchema, payload) },
    });
  }

  updateSet(id: string, payload: unknown) {
    return prisma.workoutSet.update({
      where: { id },
      data: parse(PlanSetSchema.partial(), payload),
    });
  }

  async deleteSet(id: string) {
    const set = await prisma.workoutSet.findUniqueOrThrow({
      where: { id },
      include: { workoutExercise: { select: { workoutPlanId: true } } },
    });
    await this.refuseIfStarted(set.workoutExercise.workoutPlanId);
    await prisma.workoutSet.delete({ where: { id } });
    return { message: 'Set deleted', success: true };
  }

  /** The logged sets belong to these exercises: replacing them would erase what the athlete did. */
  private async refuseIfStarted(workoutPlanId: string) {
    const session = await prisma.workoutSession.findUnique({
      where: { workoutPlanId },
      select: { id: true },
    });
    if (session) {
      throw new ConflictException(
        'This workout was already started, so its exercises cannot change. Make a new plan instead.',
      );
    }
  }
}
