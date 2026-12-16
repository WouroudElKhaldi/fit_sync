import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { Prisma, prisma } from '@fitsync/database';
import { createHash } from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { scoreOldWorkouts } from '../session/finish-workout';

interface Credit {
  author: string;
  license: string;
  source: string;
}
interface Library {
  muscles: Record<string, { name: string; latin: string; group: string; map: string[]; does: string; about: string }>;
  equipment: Record<
    string,
    { name: string; kind: string; weights: number[]; about: string; image?: Credit & { url: string; small: string } }
  >;
  exercises: {
    slug: string;
    name: string;
    family: string;
    category: string;
    level: string | null;
    force: string | null;
    mechanic: string | null;
    measure: 'REPS' | 'TIME';
    equipment: string;
    needs: string[];
    primary: string[];
    secondary: string[];
    steps: string[];
    move: string | null;
    image?: Credit & { url: string; small: string };
    video?: Credit & { url: string };
    text?: Credit;
  }[];
}

// The names of the first, small dictionary. Their rows are kept, so existing plans stay connected.
const OLD_MUSCLES: Record<string, string> = {
  'Pectoralis Major': 'chest',
  'Latissimus Dorsi': 'lats',
  Quadriceps: 'quadriceps',
  Hamstrings: 'hamstrings',
  Deltoids: 'shoulders',
  'Triceps Brachii': 'triceps',
  'Biceps Brachii': 'biceps',
};
const OLD_EQUIPMENT: Record<string, string> = {
  Barbell: 'barbell',
  Dumbbell: 'dumbbell',
  'Cable Machine': 'cable',
  'Leg Press Machine': 'machine',
  Bodyweight: 'body-only',
};

const json = (value?: object) => (value ? { ...value } : Prisma.DbNull);

/** Loads the exercise library when the API starts and the file is newer than the database. */
@Injectable()
export class SeederService implements OnModuleInit {
  private readonly logger = new Logger(SeederService.name);

  async onModuleInit() {
    try {
      await this.loadLibrary();
    } catch (error) {
      // The API is still useful without the newest library.
      this.logger.error('The exercise library could not be loaded', error);
    }
    try {
      const count = await scoreOldWorkouts(prisma);
      if (count) this.logger.log(`Gave points to ${count} older workouts`);
    } catch (error) {
      this.logger.error('Older workouts have no points yet', error);
    }
  }

  async loadLibrary() {
    const file = path.join(
      path.dirname(require.resolve('@fitsync/database/package.json')),
      'library',
      'exercises.json',
    );
    const raw = fs.readFileSync(file, 'utf8');
    const version = createHash('sha256').update(raw).digest('hex').slice(0, 16);
    const loaded = await prisma.libraryState.findUnique({ where: { id: 1 } });
    if (loaded?.version === version) return;

    const library = JSON.parse(raw) as Library;
    const muscles = await this.loadMuscles(library);
    const equipment = await this.loadEquipment(library);
    const existing = await prisma.exercise.findMany({
      select: { id: true, slug: true, name: true },
    });
    const bySlug = new Map(existing.map((e) => [e.slug, e.id]));
    const byName = new Map(existing.map((e) => [e.name.toLowerCase(), e.id]));

    for (const item of library.exercises) {
      const data = {
        slug: item.slug,
        name: item.name,
        family: item.family,
        category: item.category,
        level: item.level,
        force: item.force,
        mechanic: item.mechanic,
        measure: item.measure,
        needs: item.needs,
        move: item.move,
        image: json(item.image),
        video: json(item.video),
        credit: json(item.text),
        steps: item.steps,
        equipmentId: equipment.get(item.equipment),
      };
      const targets = [
        ...item.primary.map((slug) => ({ muscleId: muscles.get(slug)!, targetType: 'PRIMARY' as const })),
        ...item.secondary.map((slug) => ({ muscleId: muscles.get(slug)!, targetType: 'SECONDARY' as const })),
      ];
      const id = bySlug.get(item.slug) ?? byName.get(item.name.toLowerCase());
      if (id) {
        await prisma.exercise.update({
          where: { id },
          data: { ...data, muscles: { deleteMany: {}, create: targets } },
        });
      } else {
        await prisma.exercise.create({
          data: { ...data, muscles: { create: targets } },
        });
      }
    }
    // From the first dictionary: a bench is something you also need, not what you lift.
    await prisma.equipment.deleteMany({
      where: { name: 'Bench', slug: null, exercises: { none: {} } },
    });
    await prisma.libraryState.upsert({
      where: { id: 1 },
      update: { version },
      create: { id: 1, version },
    });
    this.logger.log(`Exercise library loaded: ${library.exercises.length} exercises`);
  }

  private async loadMuscles(library: Library) {
    const rows = await prisma.muscle.findMany();
    const ids = new Map<string, string>();
    for (const [slug, { group, ...muscle }] of Object.entries(library.muscles)) {
      const row = rows.find((r) => r.slug === slug || r.name === muscle.name || OLD_MUSCLES[r.name] === slug);
      const data = { slug, category: group, ...muscle };
      const { id } = row
        ? await prisma.muscle.update({ where: { id: row.id }, data })
        : await prisma.muscle.create({ data });
      ids.set(slug, id);
    }
    return ids;
  }

  private async loadEquipment(library: Library) {
    const rows = await prisma.equipment.findMany();
    const ids = new Map<string, string>();
    for (const [slug, item] of Object.entries(library.equipment)) {
      const row = rows.find((r) => r.slug === slug || r.name === item.name || OLD_EQUIPMENT[r.name] === slug);
      const data = { slug, ...item, image: json(item.image) };
      const { id } = row
        ? await prisma.equipment.update({ where: { id: row.id }, data })
        : await prisma.equipment.create({ data });
      ids.set(slug, id);
    }
    return ids;
  }
}
