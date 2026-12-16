import { Injectable, NotFoundException } from '@nestjs/common';
import { prisma } from '@fitsync/database';
import {
  CreateWorkoutPlanDto,
  CreateWorkoutPlanSchema,
} from '@fitsync/shared-types';
import { parse } from '../common/validate';
import { exerciseRows } from './plan-rows';

@Injectable()
export class WorkoutService {
  parsePlan(payload: unknown): CreateWorkoutPlanDto {
    return parse(CreateWorkoutPlanSchema, payload);
  }

  async createPlan(createdById: string, data: CreateWorkoutPlanDto) {
    if (data.id) {
      // The phone did not hear our first answer and asks again.
      const before = await prisma.workoutPlan.findFirst({
        where: { id: data.id, createdById },
      });
      if (before) return { message: 'Workout plan saved', plan: before };
    }
    const plan = await prisma.workoutPlan.create({
      data: {
        ...data,
        createdById,
        scheduledDate: data.scheduledDate && new Date(data.scheduledDate),
        exercises: { create: exerciseRows(data.exercises) },
      },
      include: {
        exercises: {
          include: {
            exercise: true,
            sets: {
              orderBy: { setIndex: 'asc' },
            },
          },
          orderBy: { orderIndex: 'asc' },
        },
      },
    });

    return {
      message: 'Workout plan saved',
      plan,
    };
  }

  async getClientPlans(clientId: string) {
    return prisma.workoutPlan.findMany({
      where: { clientId },
      include: {
        createdBy: {
          select: { fullName: true, role: true },
        },
        exercises: {
          include: {
            exercise: {
              select: { name: true, equipment: true, move: true, image: true, measure: true },
            },
            sets: {
              orderBy: { setIndex: 'asc' },
            },
          },
          orderBy: { orderIndex: 'asc' },
        },
        session: true,
      },
      orderBy: { scheduledDate: 'desc' },
    });
  }

  async getPlanById(planId: string) {
    const plan = await prisma.workoutPlan.findUnique({
      where: { id: planId },
      include: {
        createdBy: { select: { fullName: true } },
        client: { select: { fullName: true } },
        exercises: {
          include: {
            equipment: true,
            exercise: {
              include: {
                equipment: true,
                muscles: {
                  include: { muscle: true },
                },
              },
            },
            sets: { orderBy: { setIndex: 'asc' } },
          },
          orderBy: { orderIndex: 'asc' },
        },
        session: {
          include: { loggedSets: { orderBy: { setIndex: 'asc' } } },
        },
      },
    });

    if (!plan) {
      throw new NotFoundException('Workout plan template not found');
    }

    return plan;
  }

  async getVolumeAnalytics(clientId: string) {
    const user = await prisma.user.findUnique({
      where: { id: clientId },
      select: {
        weeklyGoalDays: true,
        weeklyGoalHours: true,
        weeklyGoalCalories: true,
      },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    // Get all completed sessions for this client
    const sessions = await prisma.workoutSession.findMany({
      where: {
        workoutPlan: { clientId },
        completedAt: { not: null },
      },
      select: {
        startedAt: true,
        completedAt: true,
        totalVolume: true,
        caloriesBurned: true,
        workoutPlan: { select: { title: true } },
      },
      orderBy: { completedAt: 'asc' },
    });

    // The last 7 days
    const oneWeekAgo = new Date();
    oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);

    let activeCalories = 0;
    let weeklyTimeHours = 0;
    let totalSessionsThisWeek = 0;

    sessions.forEach((s) => {
      if (s.completedAt && s.completedAt >= oneWeekAgo) {
        totalSessionsThisWeek++;
        activeCalories += s.caloriesBurned || 0;
        const durationHours = (s.completedAt.getTime() - s.startedAt.getTime()) / (1000 * 60 * 60);
        weeklyTimeHours += durationHours;
      }
    });

    // Map to a format suitable for charts
    const volumeData = sessions.map((s) => ({
      date: s.completedAt,
      volume: s.totalVolume,
      workout: s.workoutPlan.title,
    }));

    return {
      volumeData,
      summary: {
        activeCalories: Math.round(activeCalories),
        weeklyTimeHours: Number(weeklyTimeHours.toFixed(1)),
        totalSessionsThisWeek,
        weeklyGoalDays: user.weeklyGoalDays,
        weeklyGoalHours: user.weeklyGoalHours,
        weeklyGoalCalories: user.weeklyGoalCalories,
      },
    };
  }

  async getTrainerPlans(trainerId: string, everyone: boolean) {
    return prisma.workoutPlan.findMany({
      where: everyone ? {} : { createdById: trainerId },
      include: {
        client: {
          select: { id: true, fullName: true, email: true },
        },
        exercises: {
          include: {
            exercise: {
              select: { name: true, equipment: true, move: true, image: true, measure: true },
            },
            sets: {
              orderBy: { setIndex: 'asc' },
            },
          },
          orderBy: { orderIndex: 'asc' },
        },
        session: true,
      },
      orderBy: { scheduledDate: 'desc' },
    });
  }
}
