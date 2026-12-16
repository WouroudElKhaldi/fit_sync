import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { prisma, Prisma } from '@fitsync/database';
import { carriesBody, ChallengeResultSchema, ChallengeSchema, challengeScore } from '@fitsync/shared-types';
import type { AuthUser } from '../auth/token.service';
import { parse } from '../common/validate';
import { ChatGateway } from '../message/chat.gateway';
import { bodyOf } from '../session/finish-workout';
import { PERSON_CARD, RelationsService } from './relations.service';

const FULL = {
  challenger: { select: PERSON_CARD },
  challenged: { select: PERSON_CARD },
  exercise: { select: { id: true, name: true, move: true, image: true, category: true, measure: true, equipment: { select: { slug: true, name: true } } } },
} satisfies Prisma.ChallengeInclude;
type Full = Prisma.ChallengeGetPayload<{ include: typeof FULL }>;
export interface Result { reps: number; weight: number; seconds: number; score: number; at: string }

@Injectable()
export class ChallengesService {
  constructor(
    private readonly relations: RelationsService,
    private readonly chat: ChatGateway,
  ) {}

  private view(me: string, c: Full) {
    const iAsked = c.challengerId === me;
    const [mine, theirs] = (iAsked ? [c.challengerResult, c.challengedResult] : [c.challengedResult, c.challengerResult]) as unknown as (Result | null)[];
    const open = c.status === 'FINISHED' || !!mine;
    return {
      id: c.id, status: c.status, goal: c.goal, target: c.target, fair: c.fair, endsAt: c.endsAt, createdAt: c.createdAt, iAsked,
      other: iAsked ? c.challenged : c.challenger, exercise: c.exercise, mine,
      // Their number stays hidden until you did yours, so nobody stops one rep later.
      theirs: open ? theirs : null, theyDid: !!theirs,
      won: c.status !== 'FINISHED' ? null : c.winnerId === null ? 'equal' : c.winnerId === me ? 'me' : 'them',
    };
  }

  async list(me: string) {
    await this.closeOld(me);
    const all = await prisma.challenge.findMany({ where: { status: { not: 'DECLINED' }, OR: [{ challengerId: me }, { challengedId: me }] }, include: FULL, orderBy: { createdAt: 'desc' }, take: 60 });
    return all.map((c) => this.view(me, c));
  }

  /** After the last day the one who did it wins. Nobody did it: it just disappears. */
  private async closeOld(me: string) {
    const late = await prisma.challenge.findMany({ where: { endsAt: { lt: new Date() }, status: { in: ['PENDING', 'ACCEPTED'] }, OR: [{ challengerId: me }, { challengedId: me }] } });
    for (const c of late) {
      const winnerId = c.challengerResult ? c.challengerId : c.challengedResult ? c.challengedId : null;
      await prisma.challenge.update({ where: { id: c.id }, data: c.status === 'ACCEPTED' && winnerId ? { status: 'FINISHED', winnerId } : { status: 'DECLINED' } });
    }
  }

  async create(caller: AuthUser, payload: unknown) {
    const data = parse(ChallengeSchema, payload);
    const r = await this.relations.between(caller.id, data.userId);
    if (r.self) throw new BadRequestException('Choose somebody else');
    if (r.following !== 'ACCEPTED' || r.apart || r.restrictedMe) throw new ForbiddenException('You can challenge people you follow');
    const exercise = await prisma.exercise.findUnique({ where: { id: data.exerciseId }, select: { name: true } });
    if (!exercise) throw new NotFoundException('This exercise is not here');
    const open = await prisma.challenge.count({ where: { challengerId: caller.id, challengedId: data.userId, status: { in: ['PENDING', 'ACCEPTED'] }, endsAt: { gt: new Date() } } });
    if (open >= 3) throw new BadRequestException('You already have three open challenges with this person');
    const challenge = await prisma.challenge.create({
      data: { challengerId: caller.id, challengedId: data.userId, exerciseId: data.exerciseId, goal: data.goal, target: data.goal === 'FASTEST' ? data.target : null, fair: data.fair, endsAt: new Date(Date.now() + data.days * 86_400_000) },
      include: FULL,
    });
    await this.tell(data.userId, 'New challenge', `${caller.fullName} challenges you: ${exercise.name}.`, challenge.id);
    return this.view(caller.id, challenge);
  }

  async answer(caller: AuthUser, id: string, accept: boolean) {
    const { count } = await prisma.challenge.updateMany({ where: { id, challengedId: caller.id, status: 'PENDING', endsAt: { gt: new Date() } }, data: { status: accept ? 'ACCEPTED' : 'DECLINED' } });
    if (!count) throw new NotFoundException('This challenge is gone');
    const challenge = await prisma.challenge.findUniqueOrThrow({ where: { id }, include: FULL });
    if (accept) await this.tell(challenge.challengerId, 'Challenge accepted', `${caller.fullName} is in: ${challenge.exercise.name}.`, id);
    return this.view(caller.id, challenge);
  }

  /** Each person has one try. The second one decides it. */
  async submit(caller: AuthUser, id: string, payload: unknown) {
    const result = parse(ChallengeResultSchema, payload);
    const body = await prisma.$transaction((tx) => bodyOf(tx, caller.id));
    const done = await prisma.$transaction(async (tx) => {
      // Both may press the button in the same second.
      await tx.$queryRaw`SELECT id FROM "Challenge" WHERE id = ${id} FOR UPDATE`;
      const c = await tx.challenge.findFirst({ where: { id, status: 'ACCEPTED', endsAt: { gt: new Date() }, OR: [{ challengerId: caller.id }, { challengedId: caller.id }] }, include: FULL });
      if (!c) throw new NotFoundException('This challenge is not open');
      const iAsked = c.challengerId === caller.id;
      if (iAsked ? c.challengerResult : c.challengedResult) throw new BadRequestException('You already did this challenge');
      const ownBody = carriesBody({ category: c.exercise.category, move: c.exercise.move, equipment: c.exercise.equipment?.slug });
      const mine: Result = { ...result, score: challengeScore(c.goal, result, body, { fair: c.fair, target: c.target, ownBody }), at: new Date().toISOString() };
      const theirs = (iAsked ? c.challengedResult : c.challengerResult) as unknown as Result | null;
      const other = iAsked ? c.challengedId : c.challengerId;
      return tx.challenge.update({
        where: { id },
        data: {
          [iAsked ? 'challengerResult' : 'challengedResult']: mine as unknown as Prisma.InputJsonValue,
          ...(theirs && { status: 'FINISHED' as const, winnerId: mine.score === theirs.score ? null : mine.score > theirs.score ? caller.id : other }),
        },
        include: FULL,
      });
    });
    const other = done.challengerId === caller.id ? done.challengedId : done.challengerId;
    await this.tell(other, done.status === 'FINISHED' ? 'Challenge finished' : 'Your turn', done.status === 'FINISHED' ? `See who won: ${done.exercise.name}.` : `${caller.fullName} did the challenge: ${done.exercise.name}.`, id);
    return this.view(caller.id, done);
  }

  private tell(userId: string, title: string, message: string, challengeId: string) {
    return this.chat.notify({ userId, title, message, type: 'CHALLENGE', data: { challengeId } });
  }
}
