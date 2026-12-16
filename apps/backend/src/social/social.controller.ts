import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser, Roles } from '../auth/auth.decorators';
import type { AuthUser } from '../auth/token.service';
import { ChallengesService } from './challenges.service';
import { LeaderboardService, type BoardQuery } from './leaderboard.service';
import { PeopleService } from './people.service';
import { PostsService } from './posts.service';

const Id = (name = 'id') => Param(name, ParseUUIDPipe);

/** The person acting is always the signed-in one. */
@Controller('social')
export class SocialController {
  constructor(
    private readonly people: PeopleService,
    private readonly posts: PostsService,
    private readonly boards: LeaderboardService,
    private readonly challenges: ChallengesService,
  ) {}

  // ─── People ─────────────────────────────────────────────
  @Get('people') find(@CurrentUser() me: AuthUser, @Query('q') q?: string) { return this.people.find(me, q); }
  @Get('people/:id') profile(@CurrentUser() me: AuthUser, @Id() id: string) { return this.people.profile(me, id); }
  @Get('people/:id/posts') postsOf(@CurrentUser() me: AuthUser, @Id() id: string, @Query('page') page?: string) { return this.posts.of(me.id, id, Math.min(10_000, Math.max(0, Math.trunc(Number(page)) || 0))); }
  @Get('people/:id/followers') followers(@CurrentUser() me: AuthUser, @Id() id: string) { return this.people.list(me, id, 'followers'); }
  @Get('people/:id/following') following(@CurrentUser() me: AuthUser, @Id() id: string) { return this.people.list(me, id, 'following'); }
  @Post('follow/:id') follow(@CurrentUser() me: AuthUser, @Id() id: string) { return this.people.follow(me, id); }
  @Delete('follow/:id') unfollow(@CurrentUser() me: AuthUser, @Id() id: string) { return this.people.unfollow(me.id, id); }
  @Delete('followers/:id') removeFollower(@CurrentUser() me: AuthUser, @Id() id: string) { return this.people.removeFollower(me.id, id); }
  @Get('requests') requests(@CurrentUser() me: AuthUser) { return this.people.requests(me.id); }
  @Post('requests/:id') accept(@CurrentUser() me: AuthUser, @Id() id: string) { return this.people.answer(me, id, true); }
  @Delete('requests/:id') refuse(@CurrentUser() me: AuthUser, @Id() id: string) { return this.people.answer(me, id, false); }
  @Post('restrict/:id') restrict(@CurrentUser() me: AuthUser, @Id() id: string) { return this.people.restrict(me.id, id, true); }
  @Delete('restrict/:id') unrestrict(@CurrentUser() me: AuthUser, @Id() id: string) { return this.people.restrict(me.id, id, false); }
  @Get('limits') limits(@CurrentUser() me: AuthUser) { return this.people.limits(me.id); }

  // ─── Posts ──────────────────────────────────────────────
  @Get('feed') feed(@CurrentUser() me: AuthUser, @Query('before') before?: string) { return this.posts.feed(me.id, before); }
  @Get('posts/:id') post(@CurrentUser() me: AuthUser, @Id() id: string) { return this.posts.one(me, id); }
  @Delete('posts/:id') removePost(@CurrentUser() me: AuthUser, @Id() id: string) { return this.posts.remove(me, id); }
  @Post('posts/:id/like') like(@CurrentUser() me: AuthUser, @Id() id: string) { return this.posts.like(me, id, true); }
  @Delete('posts/:id/like') unlike(@CurrentUser() me: AuthUser, @Id() id: string) { return this.posts.like(me, id, false); }
  @Throttle({ default: { ttl: 60_000, limit: 20 } })
  @Post('posts/:id/comments') comment(@CurrentUser() me: AuthUser, @Id() id: string, @Body() payload: unknown) { return this.posts.comment(me, id, payload); }
  @Delete('comments/:id') removeComment(@CurrentUser() me: AuthUser, @Id() id: string) { return this.posts.removeComment(me, id); }
  @Throttle({ default: { ttl: 3_600_000, limit: 20 } })
  @Post('reports') report(@CurrentUser() me: AuthUser, @Body() payload: unknown) { return this.posts.report(me, payload); }
  @Roles('ADMIN') @Get('reports') reports() { return this.posts.reports(); }
  @Roles('ADMIN') @Delete('reports/:id') closeReport(@Id() id: string) { return this.posts.closeReport(id); }

  // ─── Leaderboards and challenges ────────────────────────
  @Get('leaderboard') board(@CurrentUser() me: AuthUser, @Query() query: BoardQuery) { return this.boards.board(me, query); }
  @Get('challenges') list(@CurrentUser() me: AuthUser) { return this.challenges.list(me.id); }
  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  @Post('challenges') create(@CurrentUser() me: AuthUser, @Body() payload: unknown) { return this.challenges.create(me, payload); }
  @Post('challenges/:id/accept') takeOn(@CurrentUser() me: AuthUser, @Id() id: string) { return this.challenges.answer(me, id, true); }
  @Post('challenges/:id/decline') decline(@CurrentUser() me: AuthUser, @Id() id: string) { return this.challenges.answer(me, id, false); }
  @Post('challenges/:id/result') submit(@CurrentUser() me: AuthUser, @Id() id: string, @Body() payload: unknown) { return this.challenges.submit(me, id, payload); }
}
