import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { prisma, Prisma } from '@fitsync/database';
import {
  RateTrainerSchema,
  UpdateTrainerProfileSchema,
} from '@fitsync/shared-types';
import type { AuthUser } from '../auth/token.service';
import { parse } from '../common/validate';

const WITH_NAME = {
  user: { select: { id: true, fullName: true, avatar: true } },
} satisfies Prisma.TrainerProfileInclude;

@Injectable()
export class TrainerProfileService {
  async getProfile(userId: string) {
    const profile = await prisma.trainerProfile.findUnique({
      where: { userId },
      include: WITH_NAME,
    });
    if (!profile) throw new NotFoundException('Trainer profile not found');
    return profile;
  }

  async updateProfile(userId: string, payload: unknown) {
    await this.getProfile(userId);
    return prisma.trainerProfile.update({
      where: { userId },
      data: parse(UpdateTrainerProfileSchema, payload),
    });
  }

  async rate(caller: AuthUser, trainerId: string, payload: unknown) {
    const { rating } = parse(RateTrainerSchema, payload);
    if (caller.trainerId !== trainerId) {
      throw new ForbiddenException('You can only rate your own trainer');
    }
    await this.getProfile(trainerId);
    return prisma.$transaction(async (tx) => {
      await tx.trainerRating.upsert({
        where: { trainerId_clientId: { trainerId, clientId: caller.id } },
        update: { rating },
        create: { trainerId, clientId: caller.id, rating },
      });
      const { _avg, _count } = await tx.trainerRating.aggregate({
        where: { trainerId },
        _avg: { rating: true },
        _count: true,
      });
      return tx.trainerProfile.update({
        where: { userId: trainerId },
        data: {
          rating: Math.round((_avg.rating ?? 0) * 10) / 10,
          reviewCount: _count,
        },
      });
    });
  }

  listActiveTrainers(search?: string) {
    const text = search?.trim();
    const contains = { contains: text, mode: 'insensitive' } as const;
    return prisma.trainerProfile.findMany({
      where: {
        marketplaceActive: true,
        user: { role: 'TRAINER', isVerified: true },
        OR: text
          ? [
              { user: { fullName: contains } },
              { specialties: { hasSome: [text] } },
              { bio: contains },
            ]
          : undefined,
      },
      include: WITH_NAME,
      orderBy: [{ rating: 'desc' }, { reviewCount: 'desc' }],
      take: 100,
    });
  }
}
