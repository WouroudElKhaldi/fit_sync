import { prisma } from '@fitsync/database';
import { hashPassword } from '../auth/passwords';
import { finishWorkout } from '../session/finish-workout';

/**
 * Fills an empty database with one gym: an admin, a coach, four athletes, months of training and what they say about it.
 * Run it again any time: it replaces only the demo accounts.
 *   DEMO_PASSWORD=... npm run db:demo
 */
const PASSWORD = process.env.DEMO_PASSWORD;
const DAY = 86_400_000;
const DOMAIN = 'demo.fitsync.dev';
const WEEKS = 20;

/** Name and kilograms, or for cardio and holds the seconds */
type Lift = [name: string, kg: number, seconds?: number];
const DAYS: { title: string; lifts: Lift[] }[] = [
  { title: 'Lower body', lifts: [['Barbell Squat', 80], ['Romanian Deadlift', 70], ['Leg Press', 140], ['Lying Leg Curls', 35], ['Standing Calf Raises', 60]] },
  { title: 'Push', lifts: [['Barbell Bench Press - Medium Grip', 55], ['Barbell Shoulder Press', 35], ['Triceps Pushdown', 25], ['Side Lateral Raise', 7.5]] },
  { title: 'Pull', lifts: [['Bent Over Barbell Row', 50], ['Wide-Grip Lat Pulldown', 45], ['Dumbbell Bicep Curl', 12.5], ['Hanging Leg Raise', 0]] },
  { title: 'Run and core', lifts: [['Running, Treadmill', 0, 1200], ['Plank', 0, 60]] },
];

const ATHLETES = [
  { name: 'Maya Haddad', strength: 0.7, weight: 61, height: 168, perWeek: 4, isPublic: true, gender: 'WOMAN', birthYear: 1999, bio: 'Training for my first pull-up.', note: 'Last set was slow but clean.' },
  { name: 'Karim Saleh', strength: 1.2, weight: 84, height: 181, perWeek: 3, isPublic: true, gender: 'MAN', birthYear: 1994, bio: 'Deadlifts and coffee.', note: 'Grip gave up before my back did.' },
  { name: 'Rana Khoury', strength: 0.6, weight: 57, height: 163, perWeek: 2, isPublic: false, gender: 'WOMAN', birthYear: 1990, bio: '', note: 'Slept badly, kept it light.' },
  { name: 'Jad Nassar', strength: 1, weight: 76, height: 177, perWeek: 2, isPublic: true, gender: 'MAN', birthYear: 2001, bio: 'New here.', note: 'Felt strong today.' },
] as const;

async function seed() {
  if (process.env.NODE_ENV === 'production') throw new Error('Demo data is not for production');
  if (!PASSWORD || PASSWORD.length < 8) throw new Error('Set DEMO_PASSWORD (8 characters or more)');

  const lifts = new Map<string, string>();
  for (const name of [...DAYS.flatMap((d) => d.lifts.map(([n]) => n)), 'Pushups']) {
    const found = await prisma.exercise.findUnique({ where: { name } });
    if (!found) throw new Error(`"${name}" is missing. Start the API once (npm run dev): it loads the exercise library.`);
    lifts.set(name, found.id);
  }

  await prisma.user.deleteMany({ where: { email: { endsWith: `@${DOMAIN}` } } });
  const passwordHash = await hashPassword(PASSWORD);
  const account = (fullName: string, role: 'ADMIN' | 'TRAINER' | 'USER', more = {}) => {
    const username = fullName.toLowerCase().replace(/\W+/g, '.');
    return prisma.user.create({ data: { email: `${username}@${DOMAIN}`, username: `demo.${username}`, fullName, role, isVerified: true, passwordHash, ...more } });
  };

  await account('Demo Admin', 'ADMIN');
  const coach = await account('Demo Coach', 'TRAINER', {
    isPublic: true,
    bio: 'Simple plans, steady progress.',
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

  const today = new Date();
  today.setHours(17, 0, 0, 0);
  const people: { id: string; fullName: string }[] = [];
  for (const [index, person] of ATHLETES.entries()) {
    const { name, strength, weight, height, perWeek, note, ...profile } = person;
    const athlete = await account(name, 'USER', { trainerId: coach.id, onLeaderboard: true, ...profile });
    people.push(athlete);
    await prisma.connection.create({ data: { requesterId: athlete.id, addresseeId: coach.id, status: 'ACCEPTED' } });
    await prisma.biometricLog.createMany({
      data: [42, 28, 14, 1].map((daysAgo, i) => ({ userId: athlete.id, weight: weight - i * 0.4, height, bodyFat: 24 - i * 0.5, loggedAt: new Date(today.getTime() - daysAgo * DAY) })),
    });

    for (let week = -WEEKS; week <= 1; week++) {
      // Nobody trains every week of the year.
      if (week < -1 && (week * 7 + index * 5) % 11 === 0) continue;
      for (let n = 0; n < perWeek; n++) {
        const day = DAYS[(n + index) % DAYS.length];
        const date = new Date(today.getTime() + (week * 7 + Math.round((n * 7) / perWeek) + 1 + (index % 2)) * DAY);
        const load = (base: number) => Math.round((base * strength * (0.85 + ((week + WEEKS) / WEEKS) * 0.2)) / 2.5) * 2.5;
        // Short days and long days
        const size = Math.abs(week * 3 + n * 2 + index) % 4;
        const count = day.lifts.length > 2 ? Math.max(2, day.lifts.length - (size === 0 ? 3 : size === 1 ? 1 : 0)) : 2;
        const plan = await prisma.workoutPlan.create({
          data: {
            title: day.title, clientId: athlete.id, createdById: coach.id, scheduledDate: date, createdAt: new Date(Math.min(date.getTime(), Date.now()) - 2 * DAY),
            exercises: {
              create: day.lifts.slice(0, count).map(([name, base, seconds], orderIndex) => ({
                exerciseId: lifts.get(name)!, orderIndex, restTimeSec: 120,
                sets: { create: Array.from({ length: seconds && seconds > 600 ? 1 : size === 3 ? 4 : 3 }, (_, setIndex) => ({ setIndex, expectedReps: seconds ? 1 : 8, expectedWeight: load(base), expectedSeconds: seconds })) },
              })),
            },
          },
          include: { exercises: { include: { sets: true }, orderBy: { orderIndex: 'asc' } } },
        });
        if (date.getTime() > Date.now()) continue;

        const sets = plan.exercises.flatMap((e) => e.sets);
        const reps = (i: number) => (sets[i].expectedSeconds ? 1 : i === sets.length - 1 ? 6 : 8);
        const reviewed = week < -1;
        const end = new Date(date.getTime() + (16 + sets.length * 3 + index * 2) * 60_000);
        const session = await prisma.workoutSession.create({
          data: { workoutPlanId: plan.id, startedAt: date, trainerRating: reviewed ? 4 : null, trainerFeedback: reviewed ? 'Good pace. Add a little weight next time.' : null },
        });
        await Promise.all(sets.map((s, i) => prisma.workoutSet.update({
          where: { id: s.id },
          data: { workoutSessionId: session.id, actualReps: reps(i), actualWeight: s.expectedWeight, status: reps(i) === s.expectedReps ? 'COMPLETED' : 'MODIFIED', durationSec: s.expectedSeconds ?? 32 + ((i * 7 + index * 5) % 16), restSec: i ? 95 + ((i * 23) % 50) : null, doneAt: new Date(date.getTime() + (i + 1) * 3 * 60_000) },
        })));
        await prisma.$transaction((tx) => finishWorkout(tx, athlete.id, session.id, end, note));
      }
    }
    await prisma.message.create({ data: { senderId: athlete.id, receiverId: coach.id, content: note } });
  }
  // Months of old posts would bury the new ones.
  const ids = people.map((p) => p.id);
  await prisma.post.deleteMany({ where: { userId: { in: ids }, createdAt: { lt: new Date(today.getTime() - 14 * DAY) } } });

  const [maya, karim, rana, jad] = people;
  const follow = (follower: { id: string }, followed: { id: string }, status: 'ACCEPTED' | 'PENDING' = 'ACCEPTED') => ({ followerId: follower.id, followedId: followed.id, status });
  await prisma.follow.createMany({
    data: [follow(maya, karim), follow(karim, maya), follow(maya, jad), follow(jad, maya), follow(rana, maya), follow(maya, coach), follow(karim, coach), follow(karim, jad), follow(maya, rana, 'PENDING'), follow(jad, rana, 'PENDING')],
  });
  const posts = await prisma.post.findMany({ where: { userId: { in: [maya.id, karim.id, jad.id] } }, orderBy: { createdAt: 'desc' } });
  for (const [i, post] of posts.entries()) {
    const fans = [maya, karim, jad].filter((p) => p.id !== post.userId).slice(0, 2 - (i % 2));
    await prisma.postLike.createMany({ data: fans.map((p) => ({ postId: post.id, userId: p.id })) });
    if (i % 3) continue;
    const comment = await prisma.comment.create({ data: { postId: post.id, userId: fans[0].id, text: 'Strong! How did the last set feel?' } });
    await prisma.comment.create({ data: { postId: post.id, userId: post.userId, parentId: comment.id, text: 'Heavy. Next week I try one more rep 💪' } });
  }

  const group = await prisma.chatGroup.create({ data: { name: 'Morning crew', createdById: karim.id, members: { create: [karim, maya, jad].map((p) => ({ userId: p.id, status: 'ACCEPTED', joinedAt: today })) } } });
  await prisma.message.create({ data: { senderId: karim.id, groupId: group.id, content: 'Who is in tomorrow at 7? ☀️' } });
  await prisma.message.create({ data: { senderId: jad.id, groupId: group.id, content: 'Me! Legs again 😅' } });
  await prisma.message.create({ data: { senderId: coach.id, receiverId: maya.id, content: 'Great week. Next one is a little heavier, take your time with the squat.' } });

  const pushups = lifts.get('Pushups')!;
  const result = (reps: number, score: number) => ({ reps, weight: 0, seconds: 0, score, at: today.toISOString() });
  await prisma.challenge.createMany({
    data: [
      { challengerId: karim.id, challengedId: maya.id, exerciseId: pushups, goal: 'MOST_REPS', status: 'PENDING', endsAt: new Date(Date.now() + 5 * DAY) },
      { challengerId: maya.id, challengedId: jad.id, exerciseId: lifts.get('Plank')!, goal: 'LONGEST', status: 'ACCEPTED', endsAt: new Date(Date.now() + 3 * DAY) },
      { challengerId: maya.id, challengedId: karim.id, exerciseId: pushups, goal: 'MOST_REPS', status: 'FINISHED', endsAt: new Date(Date.now() - DAY), challengerResult: result(24, 24), challengedResult: result(21, 21), winnerId: maya.id },
    ],
  });

  const asking = await account('Lea Fares', 'USER');
  await prisma.connection.create({ data: { requesterId: asking.id, addresseeId: coach.id } });
  console.log(`Demo accounts (password: your DEMO_PASSWORD)\n  demo.admin@${DOMAIN}\n  demo.coach@${DOMAIN}\n  maya.haddad@${DOMAIN}`);
}

seed()
  .catch((error: Error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => void prisma.$disconnect());
