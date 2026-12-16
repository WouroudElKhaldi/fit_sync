import { Injectable, NotFoundException } from '@nestjs/common';
import { prisma } from '@fitsync/database';

@Injectable()
export class TrainerService {
  async getClients(trainerId: string) {
    const trainer = await prisma.user.findUnique({
      where: { id: trainerId },
      include: {
        clients: {
          select: {
            id: true,
            fullName: true,
            email: true,
            avatar: true,
            username: true,
            createdAt: true,
            biometrics: {
              orderBy: { loggedAt: 'desc' },
              take: 1, // Preview latest weight measurement
            },
            workoutPlans: {
              // Finished ones only: future plans would push the last session out of the list
              where: { session: { completedAt: { not: null } } },
              include: {
                session: { select: { totalVolume: true, completedAt: true } },
              },
              orderBy: { scheduledDate: 'desc' },
              take: 5,
            },
          },
        },
      },
    });

    if (!trainer) {
      throw new NotFoundException('Trainer account profile not found');
    }

    return trainer.clients;
  }

  async getClientProgress(trainerId: string, clientId: string) {
    const client = await prisma.user.findUnique({
      where: { id: clientId },
      include: {
        biometrics: {
          orderBy: { loggedAt: 'asc' }, // Order chronologically to draw trendlines
        },
        workoutPlans: {
          include: {
            exercises: {
              orderBy: { orderIndex: 'asc' },
              include: { exercise: { select: { move: true, image: true, equipment: { select: { slug: true } } } } },
            },
            session: {
              include: {
                loggedSets: {
                  include: { workoutExercise: { include: { exercise: true } } },
                },
              },
            },
          },
          orderBy: { scheduledDate: 'asc' },
        },
      },
    });

    if (!client) {
      throw new NotFoundException(
        'Client not found',
      );
    }

    // Find the date they officially became this trainer's trainee
    // by looking at the accepted connection record
    const connection = await prisma.connection.findFirst({
      where: {
        status: 'ACCEPTED',
        OR: [
          { requesterId: clientId, addresseeId: trainerId },
          { requesterId: trainerId, addresseeId: clientId },
        ],
      },
      orderBy: { updatedAt: 'desc' },
    });

    const now = new Date();

    return {
      client: {
        id: client.id,
        fullName: client.fullName,
        email: client.email,
        bio: client.bio,
        createdAt: client.createdAt,
        weightUnit: client.weightUnit,
        lengthUnit: client.lengthUnit,
        becameTraineeAt: connection?.updatedAt ?? client.createdAt,
      },
      biometricsTimeline: client.biometrics,
      trainingSessions: client.workoutPlans
        .filter((p) => p.session?.completedAt)
        .map((p) => ({
          planId: p.id,
          title: p.title,
          scheduledDate: p.scheduledDate,
          completedAt: p.session?.completedAt,
          totalVolume: p.session?.totalVolume,
          clientNotes: p.session?.clientNotes,
        })),
      futureWorkouts: client.workoutPlans
        .filter((p) => !p.session?.completedAt && (!p.scheduledDate || new Date(p.scheduledDate) >= now))
        .map((p) => ({
          planId: p.id,
          title: p.title,
          scheduledDate: p.scheduledDate,
          exerciseCount: p.exercises.length,
          moves: p.exercises.map((e) => e.exercise.move),
          exercises: p.exercises.map(({ exercise }) => ({ image: exercise.image, move: exercise.move, equipment: exercise.equipment?.slug ?? null })),
        })),
    };
  }

  async getDashboardStats(trainerId: string) {
    const trainer = await prisma.user.findUnique({
      where: { id: trainerId },
      include: {
        clients: {
          select: {
            id: true,
            fullName: true,
            email: true,
          },
        },
      },
    });

    if (!trainer) {
      throw new NotFoundException('Trainer account profile not found');
    }

    const totalClients = trainer.clients.length;

    // Workouts created/scheduled this week
    const oneWeekAgo = new Date();
    oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);

    const workoutsThisWeek = await prisma.workoutPlan.count({
      where: {
        createdById: trainerId,
        createdAt: { gte: oneWeekAgo },
      },
    });

    // Completed sessions this week for this trainer's clients
    const clientIds = trainer.clients.map((c) => c.id);
    const completedSessionsThisWeek = await prisma.workoutSession.count({
      where: {
        workoutPlan: {
          clientId: { in: clientIds },
        },
        completedAt: { gte: oneWeekAgo },
      },
    });

    // Pending session reviews (completed sessions where trainerRating or trainerFeedback is null)
    const pendingFeedbackCount = await prisma.workoutSession.count({
      where: {
        workoutPlan: {
          clientId: { in: clientIds },
        },
        completedAt: { not: null },
        OR: [{ trainerFeedback: null }, { trainerRating: null }],
      },
    });

    // Last 5 completed sessions as recent activity
    const recentCompletedSessions = await prisma.workoutSession.findMany({
      where: {
        workoutPlan: {
          clientId: { in: clientIds },
        },
        completedAt: { not: null },
      },
      include: {
        workoutPlan: {
          select: {
            title: true,
            client: { select: { id: true, fullName: true } },
          },
        },
      },
      orderBy: { completedAt: 'desc' },
      take: 5,
    });

    const recentActivity = recentCompletedSessions.map((s) => ({
      sessionId: s.id,
      planTitle: s.workoutPlan.title,
      clientName: s.workoutPlan.client.fullName,
      clientId: s.workoutPlan.client.id,
      completedAt: s.completedAt,
      totalVolume: s.totalVolume,
    }));

    return {
      totalClients,
      workoutsThisWeek,
      completedSessionsThisWeek,
      pendingFeedbackCount,
      recentActivity,
    };
  }

  async getTrainerAnalytics(trainerId: string) {
    const trainer = await prisma.user.findUnique({
      where: { id: trainerId },
      include: {
        clients: { select: { id: true } },
      },
    });

    if (!trainer) {
      throw new NotFoundException('Trainer not found');
    }

    const clientIds = trainer.clients.map((c) => c.id);

    // Get completed sessions of the last 30 days to aggregate volume
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const sessions = await prisma.workoutSession.findMany({
      where: {
        workoutPlan: {
          clientId: { in: clientIds },
        },
        completedAt: { gte: thirtyDaysAgo },
      },
      select: {
        completedAt: true,
        totalVolume: true,
        workoutPlan: { select: { title: true } },
      },
      orderBy: { completedAt: 'asc' },
    });

    // Simple date grouping for charts
    const volumeTimeline = sessions.map((s) => ({
      date: s.completedAt,
      volume: s.totalVolume,
      workoutTitle: s.workoutPlan.title,
    }));

    return {
      volumeTimeline,
      summary30Days: {
        totalSessionsCompleted: sessions.length,
        totalVolumeLifted: sessions.reduce(
          (acc, curr) => acc + curr.totalVolume,
          0,
        ),
      },
    };
  }
}
