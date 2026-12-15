import { Injectable, NotFoundException } from '@nestjs/common';
import { prisma } from '@fitsync/database';
import { BiometricSchema, PersonalRecordSchema } from '@fitsync/shared-types';
import type { AuthUser } from '../auth/token.service';
import { parse } from '../common/validate';

@Injectable()
export class BiometricService {
  logBiometric(userId: string, payload: unknown) {
    return prisma.biometricLog.create({
      data: { userId, ...parse(BiometricSchema, payload) },
    });
  }

  getBiometricHistory(userId: string) {
    return prisma.biometricLog.findMany({
      where: { userId },
      orderBy: { loggedAt: 'asc' },
    });
  }

  async getLatestBiometric(userId: string) {
    const entry = await prisma.biometricLog.findFirst({
      where: { userId },
      orderBy: { loggedAt: 'desc' },
    });
    if (!entry) throw new NotFoundException('No measurements yet');
    return entry;
  }

  async deleteBiometricLog(caller: AuthUser, logId: string) {
    const { count } = await prisma.biometricLog.deleteMany({
      where: {
        id: logId,
        ...(caller.role !== 'ADMIN' && { userId: caller.id }),
      },
    });
    if (!count) throw new NotFoundException('Measurement not found');
    return { message: 'Measurement deleted', success: true };
  }

  async logPersonalRecord(
    userId: string,
    exerciseId: string,
    payload: unknown,
  ) {
    const { weight, reps } = parse(PersonalRecordSchema, payload);
    const exercise = await prisma.exercise.findUnique({
      where: { id: exerciseId },
      select: { id: true },
    });
    if (!exercise) throw new NotFoundException('Exercise not found');
    return prisma.personalRecord.upsert({
      where: { userId_exerciseId: { userId, exerciseId } },
      update: { weight, reps: reps ?? null, achievedAt: new Date() },
      create: { userId, exerciseId, weight, reps },
    });
  }

  getPersonalRecords(userId: string) {
    return prisma.personalRecord.findMany({
      where: { userId },
      include: { exercise: true },
      orderBy: { achievedAt: 'desc' },
    });
  }
}
