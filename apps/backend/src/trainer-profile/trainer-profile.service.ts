import { Injectable, NotFoundException } from '@nestjs/common';
import { prisma } from '@fitsync/database';

@Injectable()
export class TrainerProfileService {
  // Trainer: get their own public-facing coaching profile
  async getProfile(userId: string) {
    let profile = await prisma.trainerProfile.findUnique({
      where: { userId },
      include: {
        user: {
          select: { id: true, fullName: true, email: true },
        },
      },
    });

    if (!profile) {
      // Self-heal: check if user is a trainer and create profile if missing
      const user = await prisma.user.findUnique({ where: { id: userId } });
      if (user && user.role === 'TRAINER') {
        profile = await prisma.trainerProfile.create({
          data: {
            userId: user.id,
            bio: user.bio || 'Certified Professional Trainer',
            certifications: ['CPT'],
            specialties: ['Strength & Conditioning'],
            marketplaceActive: true,
          },
          include: {
            user: {
              select: { id: true, fullName: true, email: true },
            },
          },
        });
      } else {
        throw new NotFoundException('Trainer profile not found');
      }
    }
    return profile;
  }

  // Trainer: update certifications, specialties, bio, education
  async updateProfile(
    userId: string,
    payload: {
      bio?: string;
      education?: string;
      certifications?: string[];
      specialties?: string[];
      marketplaceActive?: boolean;
      price?: number;
      priceUnit?: string;
    },
  ) {
    const profile = await prisma.trainerProfile.findUnique({
      where: { userId },
    });
    if (!profile) throw new NotFoundException('Trainer profile not found');

    return prisma.trainerProfile.update({
      where: { userId },
      data: {
        bio: payload.bio,
        education: payload.education,
        certifications: payload.certifications,
        specialties: payload.specialties,
        marketplaceActive: payload.marketplaceActive,
        price: payload.price,
        priceUnit: payload.priceUnit,
      },
    });
  }

  // Admin/System: update trainer rating after a session review
  async updateRating(userId: string, newRating: number) {
    const profile = await prisma.trainerProfile.findUnique({
      where: { userId },
    });
    if (!profile) throw new NotFoundException('Trainer profile not found');

    const totalScore = profile.rating * profile.reviewCount + newRating;
    const newReviewCount = profile.reviewCount + 1;
    const averageRating = totalScore / newReviewCount;

    return prisma.trainerProfile.update({
      where: { userId },
      data: {
        rating: Math.round(averageRating * 10) / 10,
        reviewCount: newReviewCount,
      },
    });
  }

  // Public: list all active trainers available in the marketplace
  async listActiveTrainers(search?: string) {
    // Self-heal: find all users with role 'TRAINER' who lack a TrainerProfile
    const trainersWithoutProfile = await prisma.user.findMany({
      where: {
        role: 'TRAINER',
        trainerProfile: null,
      },
    });

    if (trainersWithoutProfile.length > 0) {
      await Promise.all(
        trainersWithoutProfile.map((t) =>
          prisma.trainerProfile.create({
            data: {
              userId: t.id,
              bio: t.bio || 'Certified Professional Trainer',
              certifications: ['CPT'],
              specialties: ['Strength & Conditioning'],
              marketplaceActive: true,
            },
          }),
        ),
      );
    }

    return prisma.trainerProfile.findMany({
      where: {
        marketplaceActive: true,
        user: {
          role: 'TRAINER',
        },
        OR: search
          ? [
              { user: { fullName: { contains: search, mode: 'insensitive' } } },
              { specialties: { hasSome: [search] } },
              { bio: { contains: search, mode: 'insensitive' } },
            ]
          : undefined,
      },
      include: {
        user: { select: { id: true, fullName: true, email: true } },
      },
      orderBy: { rating: 'desc' },
    });
  }
}
