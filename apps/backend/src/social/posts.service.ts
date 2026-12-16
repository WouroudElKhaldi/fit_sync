import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { prisma, Prisma } from '@fitsync/database';
import { ALBUM_PAGE, CommentSchema, ReportSchema } from '@fitsync/shared-types';
import type { AuthUser } from '../auth/token.service';
import { parse } from '../common/validate';
import { ChatGateway } from '../message/chat.gateway';
import type { PostFacts } from '../session/finish-workout';
import { PERSON_CARD, RelationsService } from './relations.service';

const PAGE = 15;
const PERSON = { id: true, fullName: true, username: true, avatar: true, role: true } satisfies Prisma.UserSelect;
const shape = (me: string) => ({ user: { select: { ...PERSON, showRelative: true } }, likes: { where: { userId: me }, select: { userId: true } }, _count: { select: { likes: true, comments: true } } }) satisfies Prisma.PostInclude;
type Full = Prisma.PostGetPayload<{ include: ReturnType<typeof shape> }>;

@Injectable()
export class PostsService {
  constructor(
    private readonly relations: RelationsService,
    private readonly chat: ChatGateway,
  ) {}

  private view(me: string, post: Full) {
    const { showRelative, ...person } = post.user;
    const facts = post.facts as unknown as PostFacts;
    return {
      id: post.id, createdAt: post.createdAt, person, mine: post.userId === me,
      liked: post.likes.length > 0, likes: post._count.likes, comments: post._count.comments,
      facts: { ...facts, relative: showRelative ? facts.relative : null },
    };
  }

  /** My posts and those of the people I follow. `before` is the time of the last post you have. */
  async feed(me: string, before?: string) {
    const follows = await prisma.follow.findMany({ where: { followerId: me, status: 'ACCEPTED' }, select: { followedId: true } });
    return this.page(me, { userId: { in: [me, ...follows.map((f) => f.followedId)], notIn: await this.relations.apartFrom(me) } }, before);
  }

  /** One page of somebody's posts. The first page is 0. How many there are is in the profile. */
  async of(me: string, userId: string, page = 0) {
    if (!(await this.relations.between(me, userId)).canSee) throw new ForbiddenException('This profile is private');
    const posts = await prisma.post.findMany({ where: { userId }, include: shape(me), orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], skip: page * ALBUM_PAGE, take: ALBUM_PAGE });
    return posts.map((p) => this.view(me, p));
  }

  private async page(me: string, where: Prisma.PostWhereInput, before?: string) {
    const time = before ? new Date(before) : null;
    const posts = await prisma.post.findMany({ where: { AND: [where, time && !isNaN(time.getTime()) ? { createdAt: { lt: time } } : {}] }, include: shape(me), orderBy: { createdAt: 'desc' }, take: PAGE });
    return posts.map((p) => this.view(me, p));
  }

  /** Found, and this person may see it. An admin may, to look at a report. */
  private async open(caller: AuthUser, id: string) {
    const post = await prisma.post.findUnique({ where: { id }, include: shape(caller.id) });
    if (!post || (caller.role !== 'ADMIN' && !(await this.relations.between(caller.id, post.userId)).canSee)) throw new NotFoundException('This post is not here');
    return post;
  }

  async one(caller: AuthUser, id: string) {
    const post = await this.open(caller, id);
    const apart = new Set(await this.relations.apartFrom(caller.id));
    const comments = await prisma.comment.findMany({ where: { postId: id }, orderBy: { createdAt: 'asc' }, take: 500, select: { id: true, text: true, parentId: true, createdAt: true, user: { select: PERSON } } });
    const seen = comments.filter((c) => !apart.has(c.user.id)).map((c) => ({ ...c, canDelete: caller.role === 'ADMIN' || c.user.id === caller.id || post.userId === caller.id }));
    return { ...this.view(caller.id, post), canComment: await this.relations.canComment(caller.id, post.userId), thread: seen.filter((c) => !c.parentId).map((c) => ({ ...c, replies: seen.filter((x) => x.parentId === c.id) })) };
  }

  async like(caller: AuthUser, id: string, on: boolean) {
    const post = await this.open(caller, id);
    if (on) {
      const fresh = !post.likes.length;
      await prisma.postLike.upsert({ where: { postId_userId: { postId: id, userId: caller.id } }, create: { postId: id, userId: caller.id }, update: {} });
      if (fresh && post.userId !== caller.id) await this.chat.notify({ userId: post.userId, title: 'Somebody liked your workout', message: `${caller.fullName} likes "${(post.facts as unknown as PostFacts).title}".`, type: 'POST_LIKE', data: { postId: id } });
    } else await prisma.postLike.deleteMany({ where: { postId: id, userId: caller.id } });
    return { liked: on, likes: await prisma.postLike.count({ where: { postId: id } }) };
  }

  async comment(caller: AuthUser, id: string, payload: unknown) {
    const { text, parentId } = parse(CommentSchema, payload);
    const post = await this.open(caller, id);
    if (!(await this.relations.canComment(caller.id, post.userId))) throw new ForbiddenException('You cannot comment on this post');
    const parent = parentId ? await prisma.comment.findFirst({ where: { id: parentId, postId: id }, select: { id: true, parentId: true, userId: true } }) : null;
    if (parentId && !parent) throw new NotFoundException('This comment is gone');
    // An answer to an answer stays in the same conversation.
    const comment = await prisma.comment.create({ data: { postId: id, userId: caller.id, text, parentId: parent?.parentId ?? parent?.id }, select: { id: true, text: true, parentId: true, createdAt: true, user: { select: PERSON } } });
    const apart = await this.relations.apartFrom(caller.id);
    for (const userId of new Set([post.userId, ...(parent ? [parent.userId] : [])])) {
      if (userId === caller.id || apart.includes(userId)) continue;
      await this.chat.notify({ userId, title: userId === post.userId ? 'New comment' : 'New answer', message: `${caller.fullName}: ${text.slice(0, 120)}`, type: 'POST_COMMENT', data: { postId: id } });
    }
    return { ...comment, canDelete: true };
  }

  async removeComment(caller: AuthUser, id: string) {
    const { count } = await prisma.comment.deleteMany({ where: { id, ...(caller.role !== 'ADMIN' && { OR: [{ userId: caller.id }, { post: { userId: caller.id } }] }) } });
    if (!count) throw new NotFoundException('This comment is not here');
    return { success: true };
  }

  async remove(caller: AuthUser, id: string) {
    const { count } = await prisma.post.deleteMany({ where: { id, ...(caller.role !== 'ADMIN' && { userId: caller.id }) } });
    if (!count) throw new NotFoundException('This post is not here');
    return { success: true };
  }

  async report(caller: AuthUser, payload: unknown) {
    const { postId, commentId, reason } = parse(ReportSchema, payload);
    const on = postId ?? (await prisma.comment.findUnique({ where: { id: commentId }, select: { postId: true } }))?.postId;
    if (!on) throw new NotFoundException('This comment is not here');
    await this.open(caller, on);
    const same = await prisma.report.findFirst({ where: { reporterId: caller.id, postId: postId ?? null, commentId: commentId ?? null }, select: { id: true } });
    if (!same) await prisma.report.create({ data: { reporterId: caller.id, postId, commentId, reason } });
    return { success: true };
  }

  /** For the admin: what people reported, newest first. */
  reports() {
    return prisma.report.findMany({
      orderBy: { createdAt: 'desc' }, take: 100,
      select: { id: true, reason: true, createdAt: true, reporter: { select: PERSON_CARD }, post: { select: { id: true, facts: true, user: { select: PERSON_CARD } } }, comment: { select: { id: true, text: true, postId: true, user: { select: PERSON_CARD } } } },
    });
  }

  async closeReport(id: string) {
    await prisma.report.deleteMany({ where: { id } });
    return { success: true };
  }
}
