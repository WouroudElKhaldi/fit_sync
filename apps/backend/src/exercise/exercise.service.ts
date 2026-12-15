import { Injectable, NotFoundException } from '@nestjs/common';
import { prisma, Prisma } from '@fitsync/database';

@Injectable()
export class ExerciseService {
  async findAllExercises(
    search?: string,
    pageWanted?: string,
    limitWanted?: string,
    muscleCategory?: string,
  ) {
    const page = Math.max(1, Number.parseInt(pageWanted ?? '', 10) || 1);
    const limit = Math.min(
      100,
      Math.max(1, Number.parseInt(limitWanted ?? '', 10) || 20),
    );
    const where: Prisma.ExerciseWhereInput = {
      name: search ? { contains: search, mode: 'insensitive' } : undefined,
      muscles:
        muscleCategory && muscleCategory !== 'All'
          ? { some: { muscle: { category: muscleCategory } } }
          : undefined,
    };
    const [total, data] = await Promise.all([
      prisma.exercise.count({ where }),
      prisma.exercise.findMany({
        where,
        include: { equipment: true, muscles: { include: { muscle: true } } },
        orderBy: { name: 'asc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);
    return { data, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async findAllMuscles() {
    return prisma.muscle.findMany({
      orderBy: [{ category: 'asc' }, { name: 'asc' }],
    });
  }

  async findAllEquipment() {
    return prisma.equipment.findMany({
      orderBy: { name: 'asc' },
    });
  }

  async findExercisesByMuscle(muscleId: string) {
    const muscle = await prisma.muscle.findUnique({
      where: { id: muscleId },
    });

    if (!muscle) {
      throw new NotFoundException('Muscle group not found');
    }

    // Query exercise associations targeting this specific muscle ID
    const mappings = await prisma.exerciseMuscle.findMany({
      where: { muscleId },
      include: {
        exercise: {
          include: {
            equipment: true,
            muscles: {
              include: { muscle: true },
            },
          },
        },
      },
    });

    return mappings.map((m) => ({
      targetType: m.targetType,
      exercise: m.exercise,
    }));
  }

  async findExerciseById(exerciseId: string) {
    const exercise = await prisma.exercise.findUnique({
      where: { id: exerciseId },
      include: {
        equipment: true,
        muscles: {
          include: { muscle: true },
        },
      },
    });

    if (!exercise) {
      throw new NotFoundException('Exercise movement not found');
    }

    return exercise;
  }
}
