import { ForbiddenException, Injectable } from '@nestjs/common';
import { prisma, Prisma } from '@fitsync/database';
import { AGE_GROUPS, KINDS, type Kind } from '@fitsync/shared-types';
import type { AuthUser } from '../auth/token.service';
import { RelationsService } from './relations.service';

const DAY = 86_400_000;
const PERIODS: Record<string, number> = { week: 7, month: 30, year: 365 };
export interface BoardQuery { scope?: string; period?: string; kind?: string; gender?: string; age?: string }
interface Row { id: string; fullName: string; username: string; avatar: string | null; points: number; minutes: number; workouts: number }

/** Points come from effort.ts: the work that was done, not who did it. Only a name and the points leave the server. */
@Injectable()
export class LeaderboardService {
  constructor(private readonly relations: RelationsService) {}

  async board(caller: AuthUser, query: BoardQuery) {
    const scope = query.scope === 'clients' || query.scope === 'everyone' ? query.scope : 'following';
    const year = new Date().getFullYear();
    const me = await prisma.user.findUniqueOrThrow({ where: { id: caller.id }, select: { birthYear: true, gender: true, onLeaderboard: true } });
    const own = { gender: me.gender, age: AGE_GROUPS.find((g) => me.birthYear && year - me.birthYear >= g.from && year - me.birthYear <= g.to)?.id ?? null };

    const where: Prisma.Sql[] = [];
    if (scope === 'clients') {
      if (caller.role === 'USER') throw new ForbiddenException('Only a coach has clients');
      where.push(Prisma.sql`u."trainerId" = ${caller.id}`);
    } else if (scope === 'following') {
      where.push(Prisma.sql`(u.id = ${caller.id} OR u.id IN (SELECT "followedId" FROM "Follow" WHERE "followerId" = ${caller.id} AND status = 'ACCEPTED'))`);
    } else {
      // Minors are never on the board of everyone, also when they joined before they told their age.
      where.push(Prisma.sql`u."onLeaderboard" AND (u."birthYear" IS NULL OR u."birthYear" <= ${year - 18})`);
    }
    // In a small circle of friends a filter would tell who is how old.
    if (scope !== 'following') {
      if (query.gender === 'WOMAN' || query.gender === 'MAN') where.push(Prisma.sql`u.gender::text = ${query.gender}`);
      const group = AGE_GROUPS.find((g) => g.id === query.age);
      if (group) where.push(Prisma.sql`u."birthYear" BETWEEN ${year - group.to} AND ${year - group.from}`);
    }
    const apart = await this.relations.apartFrom(caller.id);
    if (apart.length && scope !== 'clients') where.push(Prisma.sql`u.id NOT IN (${Prisma.join(apart)})`);

    const kind = query.kind && query.kind in KINDS ? (query.kind as Kind) : null;
    const points = kind ? Prisma.sql`COALESCE((s."effortKinds"->>${kind})::float, 0)` : Prisma.sql`s.effort`;
    const since = new Date(Date.now() - (PERIODS[query.period ?? ''] ?? 7) * DAY);
    const rows = await prisma.$queryRaw<Row[]>`
      SELECT u.id, u."fullName", u.username, u.avatar,
        ROUND(SUM(${points}))::int AS points,
        ROUND(SUM(LEAST(240, EXTRACT(EPOCH FROM (s."completedAt" - s."startedAt")) / 60)))::int AS minutes,
        COUNT(*)::int AS workouts
      FROM "WorkoutSession" s JOIN "WorkoutPlan" p ON p.id = s."workoutPlanId" JOIN "User" u ON u.id = p."clientId"
      WHERE s."completedAt" > ${since} AND ${points} > 0 AND ${Prisma.join(where, ' AND ')}
      GROUP BY u.id ORDER BY points DESC, workouts DESC LIMIT 100`;
    // The same points share a place.
    const ranked = rows.map((r) => ({ ...r, place: rows.findIndex((x) => x.points === r.points) + 1, me: r.id === caller.id }));
    return { rows: ranked, joined: me.onLeaderboard, own };
  }
}
