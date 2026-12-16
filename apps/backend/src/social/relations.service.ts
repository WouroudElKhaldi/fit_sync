import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { prisma, Prisma } from '@fitsync/database';

/** What everybody may know about somebody they can find. Never the email. */
export const PERSON_CARD = { id: true, fullName: true, username: true, avatar: true, role: true, isPublic: true } satisfies Prisma.UserSelect;

const PRIVACY = { ...PERSON_CARD, bio: true, trainerId: true, messagesFrom: true, followsFrom: true, commentsFrom: true, showRelative: true } satisfies Prisma.UserSelect;

/** The one place that decides what two people may do with each other. */
@Injectable()
export class RelationsService {
  /** Everything between the person who acts and somebody else. Blocked by them looks the same as not existing. */
  async between(me: string, otherId: string) {
    const [other, mine, theirs, blocks, restrictions, coaching] = await Promise.all([
      prisma.user.findUnique({ where: { id: otherId }, select: PRIVACY }),
      prisma.follow.findUnique({ where: { followerId_followedId: { followerId: me, followedId: otherId } }, select: { status: true } }),
      prisma.follow.findUnique({ where: { followerId_followedId: { followerId: otherId, followedId: me } }, select: { status: true } }),
      prisma.block.findMany({ where: { OR: [{ blockerId: me, blockedId: otherId }, { blockerId: otherId, blockedId: me }] }, select: { blockerId: true } }),
      prisma.restriction.findMany({ where: { OR: [{ userId: me, restrictedId: otherId }, { userId: otherId, restrictedId: me }] }, select: { userId: true } }),
      this.coached(me, otherId),
    ]);
    if (!other) throw new NotFoundException('This person is not here');
    const self = me === otherId;
    const follows = mine?.status === 'ACCEPTED';
    const blockedByMe = blocks.some((b) => b.blockerId === me);
    const blockedMe = blocks.some((b) => b.blockerId === otherId);
    const apart = blockedByMe || blockedMe;
    return {
      other,
      self,
      following: mine?.status ?? null,
      followsMe: theirs?.status ?? null,
      blockedByMe,
      blockedMe,
      restrictedByMe: restrictions.some((r) => r.userId === me),
      restrictedMe: restrictions.some((r) => r.userId === otherId),
      coaching,
      /** Posts, and everything else a private profile keeps for its followers */
      canSee: self || (!apart && (other.isPublic || follows)),
      apart,
    };
  }

  /** Trainer and client, or a coaching request that was accepted. */
  private async coached(a: string, b: string) {
    const [client, connection] = await Promise.all([
      prisma.user.findFirst({ where: { OR: [{ id: a, trainerId: b }, { id: b, trainerId: a }] }, select: { id: true } }),
      prisma.connection.findFirst({ where: { status: 'ACCEPTED', OR: [{ requesterId: a, addresseeId: b }, { requesterId: b, addresseeId: a }] }, select: { id: true } }),
    ]);
    return !!client || !!connection;
  }

  async canMessage(senderId: string, receiverId: string): Promise<boolean> {
    if (senderId === receiverId) return false;
    const r = await this.between(senderId, receiverId);
    if (r.apart || r.restrictedMe) return false;
    if (r.coaching) return true;
    // Somebody who wrote to me can always get an answer.
    if (await prisma.message.findFirst({ where: { senderId: receiverId, receiverId: senderId }, select: { id: true } })) return true;
    if (r.other.messagesFrom === 'NO_ONE') return false;
    return r.following === 'ACCEPTED' || (r.other.isPublic && r.other.messagesFrom === 'EVERYONE');
  }

  async assertCanMessage(senderId: string, receiverId: string) {
    if (senderId === receiverId) throw new BadRequestException('You cannot send a message to yourself');
    if (!(await this.canMessage(senderId, receiverId))) throw new ForbiddenException('You cannot message this person');
  }

  async canComment(me: string, ownerId: string): Promise<boolean> {
    if (me === ownerId) return true;
    const r = await this.between(me, ownerId);
    if (!r.canSee || r.restrictedMe || r.other.commentsFrom === 'NO_ONE') return false;
    return r.other.commentsFrom === 'EVERYONE' || r.following === 'ACCEPTED';
  }

  /** People I must not see and who must not see me */
  async apartFrom(me: string): Promise<string[]> {
    const blocks = await prisma.block.findMany({ where: { OR: [{ blockerId: me }, { blockedId: me }] }, select: { blockerId: true, blockedId: true } });
    return blocks.map((b) => (b.blockerId === me ? b.blockedId : b.blockerId));
  }
}
