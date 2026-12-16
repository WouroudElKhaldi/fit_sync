import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { prisma, Prisma } from '@fitsync/database';
import type { DayFact } from '@fitsync/shared-types';
import { AnalysisService } from '../analysis/analysis.service';
import type { AuthUser } from '../auth/token.service';
import { ChatGateway } from '../message/chat.gateway';
import { PERSON_CARD, RelationsService } from './relations.service';

/** Finding, following, blocking and restricting people, and what their profile shows. */
@Injectable()
export class PeopleService {
  constructor(
    private readonly relations: RelationsService,
    private readonly analysis: AnalysisService,
    private readonly chat: ChatGateway,
  ) {}

  async profile(caller: AuthUser, id: string) {
    const r = await this.relations.between(caller.id, id);
    if (r.blockedMe) throw new NotFoundException('This person is not here');
    const open = r.canSee;
    const [followers, following, workouts, posts, canMessage, own] = await Promise.all([
      prisma.follow.count({ where: { followedId: id, status: 'ACCEPTED' } }),
      prisma.follow.count({ where: { followerId: id, status: 'ACCEPTED' } }),
      open ? prisma.workoutSession.count({ where: { completedAt: { not: null }, workoutPlan: { clientId: id } } }) : null,
      open ? prisma.post.count({ where: { userId: id } }) : null,
      r.self ? false : this.relations.canMessage(caller.id, id),
      r.self ? this.own(id) : null,
    ]);
    const { id: userId, fullName, username, avatar, role, isPublic, bio } = r.other;
    return {
      person: { id: userId, fullName, username, avatar, role, isPublic, bio },
      counts: { followers, following, workouts, posts },
      relation: { self: r.self, following: r.following, followsMe: r.followsMe, blocked: r.blockedByMe, restricted: r.restrictedByMe, coaching: r.coaching, canSee: open, canMessage, canFollow: !r.self && !r.apart && r.other.followsFrom !== 'NO_ONE' },
      /** Training details stay with the person. Following somebody does not open them. */
      own,
    };
  }

  private async own(id: string): Promise<{ streak: number; days: DayFact[]; lifts: unknown[] }> {
    const [{ streak, days }, lifts] = await Promise.all([
      this.analysis.analyse(id),
      prisma.personalRecord.findMany({ where: { userId: id }, orderBy: { weight: 'desc' }, take: 5, select: { weight: true, reps: true, achievedAt: true, exercise: { select: { id: true, name: true } } } }),
    ]);
    return { streak, days, lifts };
  }

  /** By name or username, never by email. Somebody private who lets nobody follow cannot be found at all. */
  async find(caller: AuthUser, query?: string) {
    const text = query?.trim().slice(0, 60) ?? '';
    const apart = await this.relations.apartFrom(caller.id);
    const contains = { contains: text, mode: 'insensitive' } as const;
    const people = await prisma.user.findMany({
      where: {
        id: { notIn: [...apart, caller.id] }, isVerified: true, role: { not: 'ADMIN' },
        ...(text.length > 1 ? { OR: [{ fullName: contains }, { username: contains }], NOT: { isPublic: false, followsFrom: 'NO_ONE' } } : { isPublic: true, followers: { none: { followerId: caller.id } } }),
      },
      select: PERSON_CARD,
      orderBy: text.length > 1 ? { fullName: 'asc' } : { followers: { _count: 'desc' } },
      take: 30,
    });
    return this.withFollow(caller.id, people);
  }

  private async withFollow<P extends { id: string }>(me: string, people: P[]) {
    const follows = await prisma.follow.findMany({ where: { followerId: me, followedId: { in: people.map((p) => p.id) } }, select: { followedId: true, status: true } });
    const status = new Map(follows.map((f) => [f.followedId, f.status]));
    return people.map((p) => ({ ...p, following: status.get(p.id) ?? null }));
  }

  async list(caller: AuthUser, id: string, which: 'followers' | 'following') {
    const r = await this.relations.between(caller.id, id);
    if (!r.canSee) throw new ForbiddenException('Only followers can see this');
    const apart = await this.relations.apartFrom(caller.id);
    const people =
      which === 'followers'
        ? (await prisma.follow.findMany({ where: { followedId: id, status: 'ACCEPTED', followerId: { notIn: apart } }, orderBy: { createdAt: 'desc' }, take: 300, select: { follower: { select: PERSON_CARD } } })).map((f) => f.follower)
        : (await prisma.follow.findMany({ where: { followerId: id, status: 'ACCEPTED', followedId: { notIn: apart } }, orderBy: { createdAt: 'desc' }, take: 300, select: { followed: { select: PERSON_CARD } } })).map((f) => f.followed);
    return this.withFollow(caller.id, people);
  }

  async follow(caller: AuthUser, id: string) {
    if (caller.id === id) throw new BadRequestException('You cannot follow yourself');
    const r = await this.relations.between(caller.id, id);
    if (r.blockedMe) throw new NotFoundException('This person is not here');
    if (r.blockedByMe) throw new BadRequestException('Unblock this person first');
    if (r.following) return { following: r.following };
    if (r.other.followsFrom === 'NO_ONE') throw new ForbiddenException('This person does not accept followers');
    const status = r.other.isPublic && r.other.followsFrom === 'EVERYONE' ? 'ACCEPTED' : 'PENDING';
    await prisma.follow.upsert({ where: { followerId_followedId: { followerId: caller.id, followedId: id } }, create: { followerId: caller.id, followedId: id, status }, update: {} });
    await this.chat.notify(
      status === 'ACCEPTED'
        ? { userId: id, title: 'New follower', message: `${caller.fullName} follows you now.`, type: 'FOLLOW', data: { userId: caller.id } }
        : { userId: id, title: 'Follow request', message: `${caller.fullName} wants to follow you.`, type: 'FOLLOW_REQUEST', data: { userId: caller.id } },
    );
    return { following: status };
  }

  async unfollow(me: string, id: string) {
    await prisma.follow.deleteMany({ where: { followerId: me, followedId: id } });
    return { following: null };
  }

  requests(me: string) {
    return prisma.follow.findMany({ where: { followedId: me, status: 'PENDING' }, orderBy: { createdAt: 'desc' }, select: { createdAt: true, follower: { select: PERSON_CARD } } });
  }

  async answer(caller: AuthUser, followerId: string, accept: boolean) {
    const where = { followerId, followedId: caller.id, status: 'PENDING' } as const;
    const { count } = accept ? await prisma.follow.updateMany({ where, data: { status: 'ACCEPTED' } }) : await prisma.follow.deleteMany({ where });
    if (!count) throw new NotFoundException('This request is gone');
    if (accept) await this.chat.notify({ userId: followerId, title: 'You can follow now', message: `${caller.fullName} accepted your request.`, type: 'FOLLOW', data: { userId: caller.id } });
    return { accepted: accept };
  }

  async removeFollower(me: string, followerId: string) {
    await prisma.follow.deleteMany({ where: { followerId, followedId: me } });
    return { success: true };
  }

  async restrict(me: string, id: string, on: boolean) {
    if (me === id) throw new BadRequestException('You cannot restrict yourself');
    if (!on) await prisma.restriction.deleteMany({ where: { userId: me, restrictedId: id } });
    else {
      await this.relations.between(me, id);
      await prisma.restriction.upsert({ where: { userId_restrictedId: { userId: me, restrictedId: id } }, create: { userId: me, restrictedId: id }, update: {} });
    }
    return { restricted: on };
  }

  /** The people I blocked or restricted, for the settings. */
  async limits(me: string) {
    const [blocked, restricted] = await Promise.all([
      prisma.block.findMany({ where: { blockerId: me }, select: { blocked: { select: PERSON_CARD } }, orderBy: { createdAt: 'desc' } }),
      prisma.restriction.findMany({ where: { userId: me }, select: { restricted: { select: PERSON_CARD } }, orderBy: { createdAt: 'desc' } }),
    ]);
    return { blocked: blocked.map((b) => b.blocked), restricted: restricted.map((r) => r.restricted) };
  }
}

/** Opening a profile lets in everybody who was waiting. */
export async function letWaitingIn(db: Pick<Prisma.TransactionClient, 'follow'>, userId: string) {
  await db.follow.updateMany({ where: { followedId: userId, status: 'PENDING' }, data: { status: 'ACCEPTED' } });
}
