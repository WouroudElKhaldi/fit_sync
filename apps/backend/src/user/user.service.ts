import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { prisma, Prisma, Role } from '@fitsync/database';
import { AdminCreateUserSchema, UpdateUserSchema } from '@fitsync/shared-types';
import { randomBytes } from 'crypto';
import { hashPassword } from '../auth/passwords';
import type { AuthUser } from '../auth/token.service';
import { parse } from '../common/validate';
import { FilesService } from '../files/files.service';
import { letWaitingIn } from '../social/people.service';

/** Everything about a user that may leave the server. Never the password or the codes. */
const PROFILE = {
  id: true,
  email: true,
  username: true,
  fullName: true,
  bio: true,
  role: true,
  avatar: true,
  isPublic: true,
  messagesFrom: true,
  followsFrom: true,
  commentsFrom: true,
  showRelative: true,
  birthYear: true,
  gender: true,
  onLeaderboard: true,
  isVerified: true,
  weightUnit: true,
  lengthUnit: true,
  notificationLeadMinutes: true,
  weeklyGoalDays: true,
  weeklyGoalHours: true,
  weeklyGoalCalories: true,
  trainerId: true,
  createdAt: true,
  updatedAt: true,
  trainerProfile: true,
} satisfies Prisma.UserSelect;

const PERSON = { id: true, fullName: true, email: true, avatar: true } as const;

const alreadyUsed = (error: unknown): never => {
  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  ) {
    throw new ConflictException('This email or username is already used');
  }
  throw error;
};

@Injectable()
export class UserService {
  constructor(private readonly files: FilesService) {}

  async getUserProfile(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        ...PROFILE,
        trainer: { select: { ...PERSON, bio: true, role: true, trainerProfile: true } },
        clients: { select: PERSON },
      },
    });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  /** Returns a one-time password for the admin to pass on. It is not stored anywhere readable. */
  async adminCreateUser(payload: unknown) {
    const data = parse(AdminCreateUserSchema, payload);
    const temporaryPassword = randomBytes(9).toString('base64url');
    const user = await prisma.user
      .create({
        data: {
          ...data,
          passwordHash: await hashPassword(temporaryPassword),
          isVerified: true,
          trainerProfile: data.role === 'TRAINER' ? { create: {} } : undefined,
        },
        select: PROFILE,
      })
      .catch(alreadyUsed);
    return { ...user, temporaryPassword };
  }

  async updateUserProfile(caller: AuthUser, userId: string, payload: unknown) {
    const { password, role, trainerProfile, ...fields } = parse(
      UpdateUserSchema,
      payload,
    );
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { role: true },
    });
    if (!user) throw new NotFoundException('User not found');

    const newRole = caller.role === 'ADMIN' ? role : undefined;
    if (newRole && newRole !== 'ADMIN') await this.keepOneAdmin(userId);

    if (fields.birthYear && new Date().getFullYear() - fields.birthYear < 18) fields.onLeaderboard = false;
    const opens = fields.isPublic === true && (fields.followsFrom ?? (await prisma.user.findUnique({ where: { id: userId }, select: { followsFrom: true } }))?.followsFrom) === 'EVERYONE';
    if (opens) await letWaitingIn(prisma, userId);

    return prisma.user
      .update({
        where: { id: userId },
        data: {
          ...fields,
          role: newRole,
          ...(password && {
            passwordHash: await hashPassword(password),
            // Your own session stays open when you change your own password.
            ...(caller.id !== userId && { tokenVersion: { increment: 1 } }),
          }),
          ...(trainerProfile &&
            (newRole ?? user.role) === 'TRAINER' && {
              trainerProfile: {
                upsert: { create: trainerProfile, update: trainerProfile },
              },
            }),
        },
        select: PROFILE,
      })
      .catch(alreadyUsed);
  }

  async deleteAccount(userId: string) {
    await this.keepOneAdmin(userId);
    await this.files.remove({ userId });
    const { count } = await prisma.user.deleteMany({ where: { id: userId } });
    if (!count) throw new NotFoundException('User not found');
    return { message: 'Account deleted', success: true };
  }

  async assignTrainer(clientId: string, trainerId?: string) {
    const trainer = await prisma.user.findFirst({
      where: { id: trainerId ?? '', role: 'TRAINER' },
      select: { id: true },
    });
    if (!trainer) throw new BadRequestException('Choose a trainer');
    const { count } = await prisma.user.updateMany({
      where: { id: clientId, role: 'USER' },
      data: { trainerId: trainer.id },
    });
    if (!count) throw new NotFoundException('Athlete not found');
    return { id: clientId, trainerId: trainer.id };
  }

  async removeTrainer(clientId: string) {
    return prisma.user.update({
      where: { id: clientId },
      data: { trainerId: null },
      select: { id: true, fullName: true, trainerId: true },
    });
  }

  listAllUsers(role?: string) {
    return prisma.user.findMany({
      where: role && role in Role ? { role: role as Role } : undefined,
      select: {
        ...PERSON,
        username: true,
        role: true,
        isVerified: true,
        createdAt: true,
        trainerId: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async search(caller: AuthUser, query?: string) {
    const text = query?.trim();
    if (!text) return { users: [], workouts: [] };
    const contains = { contains: text, mode: 'insensitive' } as const;

    const mayFindUsers: Record<Role, Prisma.UserWhereInput> = {
      ADMIN: {},
      TRAINER: { trainerId: caller.id },
      USER: { id: { in: [caller.id, caller.trainerId ?? caller.id] } },
    };
    const mayFindPlans: Record<Role, Prisma.WorkoutPlanWhereInput> = {
      ADMIN: {},
      TRAINER: { createdById: caller.id },
      USER: { clientId: caller.id },
    };
    const [users, workouts] = await Promise.all([
      prisma.user.findMany({
        where: {
          AND: [
            mayFindUsers[caller.role],
            {
              OR: [
                { fullName: contains },
                { username: contains },
                { email: contains },
              ],
            },
          ],
        },
        select: { ...PERSON, username: true, role: true },
        take: 10,
      }),
      prisma.workoutPlan.findMany({
        where: { AND: [mayFindPlans[caller.role], { title: contains }] },
        include: { client: { select: { id: true, fullName: true } } },
        take: 10,
      }),
    ]);
    return { users, workouts };
  }

  /** Saved notifications plus a reminder for each workout that starts soon. */
  async getNotifications(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { notificationLeadMinutes: true },
    });
    if (!user) throw new NotFoundException('User not found');

    const now = new Date();
    const soon = new Date(
      now.getTime() + user.notificationLeadMinutes * 60_000,
    );
    const [saved, upcoming] = await Promise.all([
      prisma.notification.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
      prisma.workoutPlan.findMany({
        where: {
          clientId: userId,
          scheduledDate: { gt: now, lte: soon },
          session: null,
        },
        orderBy: { scheduledDate: 'asc' },
      }),
    ]);

    const reminders = upcoming.map((plan) => {
      const minutes = Math.ceil(
        (plan.scheduledDate!.getTime() - now.getTime()) / 60_000,
      );
      return {
        id: `reminder-${plan.id}`,
        title: 'Workout soon',
        body: `"${plan.title}" starts in ${minutes} minute${minutes === 1 ? '' : 's'}.`,
        time: now,
        read: false,
        type: 'REMINDER',
        icon: 'alarm',
      };
    });
    return [
      ...reminders,
      ...saved.map((n) => ({
        id: n.id,
        title: n.title,
        body: n.message,
        time: n.createdAt,
        read: n.isRead,
        type: n.type,
        data: n.data,
        icon: n.type === 'NEW_MESSAGE' ? 'chat' : 'notifications',
      })),
    ];
  }

  /** Without an admin nobody can manage the exercise library or the accounts. */
  private async keepOneAdmin(userId: string) {
    const admins = await prisma.user.findMany({
      where: { role: 'ADMIN' },
      select: { id: true },
      take: 2,
    });
    if (admins.length === 1 && admins[0].id === userId) {
      throw new ConflictException('This is the only admin account');
    }
  }
}
