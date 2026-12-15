import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { prisma, Prisma } from '@fitsync/database';
import {
  FeedbackSchema,
  LogSetSchema,
  SyncSessionDto,
} from '@fitsync/shared-types';
import { parse } from '../common/validate';
import { findRecords } from './records';
import { trainingTotals } from './training-totals';

const MONTH = 30 * 86_400_000;

const PERSON = { select: { id: true, fullName: true, email: true } } as const;
const ORDERED_SETS = { orderBy: { setIndex: 'asc' } } as const;

@Injectable()
export class SessionService {
  async startSession(workoutPlanId: string) {
    const session = await prisma
      .$transaction(async (tx) => {
        const created = await tx.workoutSession.create({
          data: { workoutPlanId },
        });
        await tx.workoutSet.updateMany({
          where: { workoutExercise: { workoutPlanId } },
          data: { workoutSessionId: created.id },
        });
        return created;
      })
      .catch((error: unknown) => {
        // Tapping Start twice: the plan already has its session.
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2002'
        ) {
          throw new ConflictException('This workout was already started');
        }
        throw error;
      });

    return prisma.workoutSession.findUnique({
      where: { id: session.id },
      include: {
        workoutPlan: {
          include: {
            exercises: {
              include: { exercise: true, sets: ORDERED_SETS },
              orderBy: { orderIndex: 'asc' },
            },
          },
        },
      },
    });
  }

  async sync(userId: string, data: SyncSessionDto) {
    // A phone clock can be wrong: nothing happens in the future, and nothing is older than a month.
    const now = Date.now();
    const moment = (value: string, after: number) =>
      new Date(Math.min(now, Math.max(after, new Date(value).getTime())));
    const startedAt = moment(data.startedAt, now - MONTH);

    await prisma.$transaction(
      async (tx) => {
        const before = await tx.workoutSession.findUnique({
          where: { workoutPlanId: data.planId },
        });
        if (before?.completedAt) return; // Already finished, for example from another device.
        const session =
          before ??
          (await tx.workoutSession.create({
            data: { workoutPlanId: data.planId, startedAt },
          }));
        if (!before) {
          await tx.workoutSet.updateMany({
            where: { workoutExercise: { workoutPlanId: data.planId } },
            data: { workoutSessionId: session.id },
          });
        }
        for (const { id, doneAt, ...result } of data.sets) {
          await tx.workoutSet.updateMany({
            where: { id, workoutSessionId: session.id },
            data: { ...result, doneAt: doneAt && moment(doneAt, startedAt.getTime()) },
          });
        }
        if (!data.completedAt) return;
        const sets = await tx.workoutSet.findMany({
          where: { workoutSessionId: session.id },
          include: { workoutExercise: { select: { exerciseId: true } } },
        });
        const completedAt = moment(data.completedAt, session.startedAt.getTime());
        await tx.workoutSession.update({
          where: { id: session.id },
          data: {
            completedAt,
            clientNotes: data.clientNotes,
            ...trainingTotals(sets, session.startedAt, completedAt),
          },
        });
        await findRecords(tx, userId, sets, completedAt);
      },
      { timeout: 20_000 },
    );
    return this.summary(userId, data.planId);
  }

  /** The finished workout, with the records it broke. */
  private async summary(userId: string, workoutPlanId: string) {
    const session = await prisma.workoutSession.findUniqueOrThrow({
      where: { workoutPlanId },
      include: { loggedSets: ORDERED_SETS },
    });
    const records = session.completedAt
      ? await prisma.personalRecord.findMany({
          where: { userId, achievedAt: session.completedAt },
          include: { exercise: { select: { name: true } } },
        })
      : [];
    return { ...session, records };
  }

  async updateSetExecution(userId: string, setId: string, payload: unknown) {
    const { count } = await prisma.workoutSet.updateMany({
      where: {
        id: setId,
        workoutSession: { completedAt: null, workoutPlan: { clientId: userId } },
      },
      data: parse(LogSetSchema, payload),
    });
    if (!count) throw new NotFoundException('This set is not being trained now');
    return prisma.workoutSet.findUnique({ where: { id: setId } });
  }

  async completeSession(
    userId: string,
    sessionId: string,
    clientNotes?: string,
  ) {
    const session = await prisma.workoutSession.findFirst({
      where: { id: sessionId, workoutPlan: { clientId: userId } },
      include: { loggedSets: true },
    });
    if (!session) throw new NotFoundException('Workout session not found');

    const completedAt = new Date();
    const { count } = await prisma.workoutSession.updateMany({
      where: { id: sessionId, completedAt: null },
      data: {
        completedAt,
        ...trainingTotals(session.loggedSets, session.startedAt, completedAt),
        clientNotes: clientNotes?.toString().slice(0, 5000),
      },
    });
    if (!count) throw new ConflictException('This workout is already finished');
    const sets = await prisma.workoutSet.findMany({
      where: { workoutSessionId: sessionId },
      include: { workoutExercise: { select: { exerciseId: true } } },
    });
    await findRecords(prisma, userId, sets, completedAt);
    return prisma.workoutSession.findUnique({
      where: { id: sessionId },
      include: { loggedSets: ORDERED_SETS },
    });
  }

  async getSession(sessionId: string) {
    const session = await prisma.workoutSession.findUnique({
      where: { id: sessionId },
      include: {
        workoutPlan: { select: { id: true, title: true, clientId: true } },
        loggedSets: ORDERED_SETS,
      },
    });
    if (!session) throw new NotFoundException('Workout session not found');
    return session;
  }

  async getSessionByPlan(workoutPlanId: string) {
    const session = await prisma.workoutSession.findUnique({
      where: { workoutPlanId },
      include: { loggedSets: ORDERED_SETS },
    });
    if (!session) throw new NotFoundException('This workout has not started');
    return session;
  }

  getSessionHistory(clientId: string) {
    return prisma.workoutSession.findMany({
      where: { workoutPlan: { clientId } },
      include: { workoutPlan: { select: { id: true, title: true } } },
      orderBy: { startedAt: 'desc' },
    });
  }

  submitTrainerFeedback(sessionId: string, payload: unknown) {
    return prisma.workoutSession.update({
      where: { id: sessionId },
      data: parse(FeedbackSchema, payload),
    });
  }

  getTrainerClientsSessions(trainerId: string, everyone: boolean) {
    return prisma.workoutSession.findMany({
      where: everyone ? {} : { workoutPlan: { client: { trainerId } } },
      include: {
        workoutPlan: {
          select: { id: true, title: true, client: PERSON, createdBy: PERSON },
        },
        loggedSets: {
          include: { workoutExercise: { include: { exercise: true } } },
          ...ORDERED_SETS,
        },
      },
      orderBy: { completedAt: { sort: 'desc', nulls: 'first' } },
      take: 200,
    });
  }
}
