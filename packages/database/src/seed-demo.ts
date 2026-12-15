import { randomBytes, scryptSync } from 'crypto';
import { prisma } from './index';

/**
 * Fills an empty database with one gym: an admin, a coach, four athletes and six weeks of training.
 * Run it again any time: it replaces only the demo accounts.
 *   DEMO_PASSWORD=... npm run seed:demo -w @fitsync/database
 */
const PASSWORD = process.env.DEMO_PASSWORD;
const DAY = 86_400_000;
const DOMAIN = 'demo.fitsync.dev';

const hash = (password: string) => {
  const salt = randomBytes(16).toString('hex');
  return `scrypt$${salt}$${scryptSync(password, salt, 64).toString('hex')}`;
};

const DAYS: { title: string; lifts: [string, number][] }[] = [
  { title: 'Lower body', lifts: [['Barbell Squat', 80], ['Romanian Deadlift', 70], ['Leg Press', 140]] },
  { title: 'Push', lifts: [['Barbell Bench Press - Medium Grip', 55], ['Barbell Shoulder Press', 35], ['Triceps Pushdown', 25]] },
  { title: 'Pull', lifts: [['Bent Over Barbell Row', 50], ['Wide-Grip Lat Pulldown', 45], ['Dumbbell Bicep Curl', 12.5]] },
];
// The names the first version of this script made up
const OLD = ['Back Squat', 'Overhead Press', 'Barbell Row', 'Biceps Curl', 'Leg Press Demo'];

const ATHLETES = [
  { name: 'Maya Haddad', strength: 0.7, weight: 61, perWeek: 3, note: 'Last set was slow but clean.' },
  { name: 'Karim Saleh', strength: 1.2, weight: 84, perWeek: 3, note: 'Grip gave up before my back did.' },
  { name: 'Rana Khoury', strength: 0.6, weight: 57, perWeek: 2, note: 'Slept badly, kept it light.' },
  { name: 'Jad Nassar', strength: 1, weight: 76, perWeek: 2, note: 'Felt strong today.' },
];

async function seed() {
  if (process.env.NODE_ENV === 'production') throw new Error('Demo data is not for production');
  if (!PASSWORD || PASSWORD.length < 8) throw new Error('Set DEMO_PASSWORD (8 characters or more)');

  await prisma.user.deleteMany({ where: { email: { endsWith: `@${DOMAIN}` } } });
  const account = (fullName: string, role: 'ADMIN' | 'TRAINER' | 'USER', more = {}) => {
    const username = fullName.toLowerCase().replace(/\W+/g, '.');
    return prisma.user.create({
      data: { email: `${username}@${DOMAIN}`, username: `demo.${username}`, fullName, role, isVerified: true, passwordHash: hash(PASSWORD), ...more },
    });
  };

  await account('Demo Admin', 'ADMIN');
  const coach = await account('Demo Coach', 'TRAINER', {
    trainerProfile: {
      create: {
        bio: 'Strength coach. Simple plans, steady progress, good technique first.',
        education: 'BSc Sports Science',
        certifications: ['Strength and Conditioning'],
        specialties: ['Strength', 'Beginners'],
        price: 30,
      },
    },
  });

  await prisma.exercise.deleteMany({ where: { name: { in: OLD }, slug: null, workouts: { none: {} } } });
  const lifts = new Map<string, string>();
  for (const [name] of DAYS.flatMap((d) => d.lifts)) {
    const found = await prisma.exercise.findUnique({ where: { name } });
    if (!found) throw new Error(`"${name}" is missing. Start the API once (npm run dev): it loads the exercise library.`);
    lifts.set(name, found.id);
  }

  const today = new Date();
  today.setHours(17, 0, 0, 0);
  for (const [index, person] of ATHLETES.entries()) {
    const athlete = await account(person.name, 'USER', { trainerId: coach.id });
    await prisma.connection.create({ data: { requesterId: athlete.id, addresseeId: coach.id, status: 'ACCEPTED' } });
    await prisma.biometricLog.createMany({
      data: [42, 28, 14, 1].map((daysAgo, i) => ({
        userId: athlete.id, weight: person.weight - i * 0.4, height: 165 + index * 4, bodyFat: 24 - i * 0.5, loggedAt: new Date(today.getTime() - daysAgo * DAY),
      })),
    });

    for (let week = -6; week <= 1; week++) {
      for (let n = 0; n < person.perWeek; n++) {
        const day = DAYS[(n + index) % DAYS.length];
        const date = new Date(today.getTime() + (week * 7 + n * 2 + 1 + (index % 2)) * DAY);
        const load = (base: number) => Math.round((base * person.strength * (1 + (week + 6) * 0.025)) / 2.5) * 2.5;
        const plan = await prisma.workoutPlan.create({
          data: {
            title: day.title, clientId: athlete.id, createdById: coach.id, scheduledDate: date, createdAt: new Date(Math.min(date.getTime(), Date.now()) - 2 * DAY),
            exercises: {
              create: day.lifts.map(([name, base], orderIndex) => ({
                exerciseId: lifts.get(name)!, orderIndex, restTimeSec: 120,
                sets: { create: [0, 1, 2].map((setIndex) => ({ setIndex, expectedReps: 8, expectedWeight: load(base) })) },
              })),
            },
          },
          include: { exercises: { include: { sets: true } } },
        });
        if (date.getTime() > Date.now()) continue;

        const sets = plan.exercises.flatMap((e) => e.sets);
        const reps = (i: number) => (i === sets.length - 1 ? 6 : 8);
        const reviewed = week < -1;
        const session = await prisma.workoutSession.create({
          data: {
            workoutPlanId: plan.id, startedAt: date, completedAt: new Date(date.getTime() + (46 + index * 4) * 60_000),
            totalVolume: sets.reduce((sum, s, i) => sum + s.expectedWeight * reps(i), 0), caloriesBurned: 320, clientNotes: person.note,
            trainerRating: reviewed ? 4 : null, trainerFeedback: reviewed ? 'Good pace. Add a little weight next time.' : null,
          },
        });
        await Promise.all(sets.map((s, i) => prisma.workoutSet.update({
          where: { id: s.id },
          data: { workoutSessionId: session.id, actualReps: reps(i), actualWeight: s.expectedWeight, status: reps(i) === 8 ? 'COMPLETED' : 'MODIFIED', durationSec: 32 + ((i * 7 + index * 5) % 16), restSec: i ? 95 + ((i * 23) % 50) : null, doneAt: new Date(date.getTime() + (i + 1) * 4 * 60_000) },
        })));
      }
    }
    for (const [name, base] of DAYS[index % DAYS.length].lifts) {
      await prisma.personalRecord.create({ data: { userId: athlete.id, exerciseId: lifts.get(name)!, weight: Math.round(base * person.strength * 1.2), reps: 3 } });
    }
    await prisma.message.create({ data: { senderId: athlete.id, receiverId: coach.id, content: person.note } });
  }

  const asking = await account('Lea Fares', 'USER');
  await prisma.connection.create({ data: { requesterId: asking.id, addresseeId: coach.id } });
  console.log(`Demo accounts (password: your DEMO_PASSWORD)\n  demo.admin@${DOMAIN}\n  demo.coach@${DOMAIN}\n  maya.haddad@${DOMAIN}`);
}

seed()
  .catch((error: Error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
