import { prisma } from './index';

async function check() {
  const users = await prisma.user.findMany({
    where: { role: 'TRAINER' },
    include: { trainerProfile: true }
  });

  console.log('=== TRAINERS IN DATABASE ===');
  console.log(JSON.stringify(users, null, 2));
}

check()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
