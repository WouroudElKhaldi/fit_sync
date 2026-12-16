import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { prisma, Role } from '@fitsync/database';
import { existsSync } from 'fs';
import { join } from 'path';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { hashPassword } from '../src/auth/passwords';
import { UPLOADS } from '../src/files/files.service';
import { SeederService } from '../src/seeder/seeder.service';

if (!/_test(\?|$)/.test(process.env.DATABASE_URL ?? '')) {
  throw new Error('These tests delete everything: use a database ending in _test');
}

type Person = { id: string; token: string };
const PASSWORD = 'correct horse';

describe('people, posts and challenges', () => {
  let app: INestApplication<App>;
  let exerciseId: string;
  let coach: Person, rival: Person, mia: Person, leo: Person, zoe: Person, max: Person;

  const call = (method: 'get' | 'post' | 'patch' | 'delete', path: string, who: Person, body?: object) =>
    request(app.getHttpServer())[method](path).set('Authorization', `Bearer ${who.token}`).send(body);
  const person = async (name: string, role: Role, trainerId?: string): Promise<Person> => {
    const email = `${name}@social.dev`;
    await prisma.user.create({ data: { email, username: `${name}s`, fullName: name, role, trainerId, isVerified: true, passwordHash: await hashPassword(PASSWORD) } });
    const { body } = await request(app.getHttpServer()).post('/auth/login').send({ email, password: PASSWORD }).expect(200);
    return { id: body.user.id, token: body.token };
  };
  const set = (who: Person, fields: object) => call('patch', `/users/${who.id}`, who, fields).expect(200);
  const write = (from: Person, to: Person, body: object = { content: 'hi' }) => call('post', `/messages/send/${from.id}`, from, { receiverId: to.id, ...body });
  const train = async (who: Person, weight = 50, title = 'Leg day') => {
    const { body } = await call('post', '/workouts/plans', who, { title, clientId: who.id, exercises: [{ exerciseId, orderIndex: 1, sets: [{ setIndex: 1, expectedReps: 5, expectedWeight: weight }, { setIndex: 2, expectedReps: 5, expectedWeight: weight }] }] }).expect(201);
    const sets = body.plan.exercises[0].sets.map((s: { id: string }) => ({ id: s.id, status: 'COMPLETED', actualReps: 5, actualWeight: weight, durationSec: 40, restSec: 80 }));
    const workout = { planId: body.plan.id, startedAt: new Date(Date.now() - 1_800_000).toISOString(), completedAt: new Date().toISOString(), sets };
    const done = await call('post', '/workouts/sessions/sync', who, workout).expect(201);
    await call('post', '/workouts/sessions/sync', who, workout).expect(201); // the phone may send it again
    return done.body as { post: { id: string }; effort: number; caloriesBurned: number };
  };

  beforeAll(async () => {
    await prisma.user.deleteMany({ where: { email: { endsWith: '@social.dev' } } });
    const module = await Test.createTestingModule({ imports: [AppModule] }).overrideProvider(SeederService).useValue({}).compile();
    app = module.createNestApplication();
    await app.listen(0);
    exerciseId = (await prisma.exercise.upsert({ where: { name: 'Social squat' }, update: {}, create: { name: 'Social squat', steps: [], move: 'squat' } })).id;
    coach = await person('cora', 'TRAINER');
    rival = await person('rudi', 'TRAINER');
    mia = await person('mia', 'USER', coach.id);
    leo = await person('leo', 'USER', coach.id);
    zoe = await person('zoe', 'USER');
    max = await person('max', 'USER');
  });
  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: { endsWith: '@social.dev' } } });
    await prisma.exercise.deleteMany({ where: { name: 'Social squat' } });
    await app?.close();
    await prisma.$disconnect();
  });

  describe('a private profile', () => {
    let post: string;
    beforeAll(async () => {
      post = (await train(mia)).post.id;
    });

    it('is what everybody starts with, and shows no posts, no email and no training', async () => {
      const { body } = await call('get', `/social/people/${mia.id}`, zoe).expect(200);
      expect(body).toMatchObject({ person: { isPublic: false }, counts: { workouts: null, posts: null }, relation: { canSee: false, canMessage: false }, own: null });
      expect(JSON.stringify(body)).not.toContain('@social.dev');
      await call('get', `/social/people/${mia.id}/posts`, zoe).expect(403);
      expect((await call('get', `/social/people/${mia.id}/posts?page=0`, mia).expect(200)).body.map((p: { id: string }) => p.id)).toContain(post);
      expect((await call('get', `/social/people/${mia.id}/posts?page=1`, mia).expect(200)).body).toEqual([]);
      await call('get', `/social/people/${mia.id}/followers`, zoe).expect(403);
      for (const [method, path] of [['get', ''], ['post', '/like'], ['post', '/comments']] as const) await call(method, `/social/posts/${post}${path}`, zoe, { text: 'x' }).expect(404);
      await write(zoe, mia).expect(403);
    });

    it('opens for a follower only after the request was accepted', async () => {
      expect((await call('post', `/social/follow/${mia.id}`, zoe).expect(201)).body.following).toBe('PENDING');
      await call('get', `/social/posts/${post}`, zoe).expect(404);
      await call('post', `/social/requests/${zoe.id}`, zoe).expect(404); // nobody accepts themselves
      expect((await call('get', '/social/requests', mia).expect(200)).body).toHaveLength(1);
      await call('post', `/social/requests/${zoe.id}`, mia).expect(201);
      expect((await call('get', '/social/feed', zoe).expect(200)).body.map((p: { id: string }) => p.id)).toContain(post);
      await write(zoe, mia).expect(201);
      // Following does not open the training itself.
      await call('get', `/analysis/${mia.id}`, zoe).expect(403);
      await call('get', `/users/${mia.id}`, zoe).expect(403);
      await call('get', `/biometrics/${mia.id}/history`, zoe).expect(403);
    });

    it('lets the coach see the training, but not the posts', async () => {
      await call('get', `/analysis/${mia.id}`, coach).expect(200);
      await call('get', `/social/posts/${post}`, coach).expect(404);
    });

    it('makes one post for each workout, however often the phone sends it', async () => {
      expect(await prisma.post.count({ where: { userId: mia.id } })).toBe(1);
    });

    it('shows strength against body weight only when the person wants that', async () => {
      await call('post', `/biometrics/${mia.id}/log`, mia, { weight: 60, height: 168 });
      await prisma.biometricLog.create({ data: { userId: mia.id, weight: 60, height: 168 } });
      const { post: heavier } = await train(mia, 60);
      const facts = async () => (await call('get', `/social/posts/${heavier.id}`, zoe).expect(200)).body.facts;
      expect(await facts()).toMatchObject({ relative: null, volume: 600, sets: 2, reps: 10, since: { volume: 20 }, records: [{ weight: 60, before: 50 }] });
      await set(mia, { showRelative: true });
      expect((await facts()).relative).toBeGreaterThan(1);
    });
  });

  describe('a public profile', () => {
    let post: string;
    beforeAll(async () => {
      await set(leo, { isPublic: true });
      post = (await train(leo)).post.id;
    });

    it('can be followed, read, liked and answered by anybody', async () => {
      expect((await call('post', `/social/follow/${leo.id}`, max).expect(201)).body.following).toBe('ACCEPTED');
      await write(max, leo).expect(201);
      await write(leo, max).expect(201); // max is private, but wrote first
      expect((await call('post', `/social/posts/${post}/like`, max).expect(201)).body.likes).toBe(1);
      expect((await call('post', `/social/posts/${post}/like`, max).expect(201)).body.likes).toBe(1);
      const first = (await call('post', `/social/posts/${post}/comments`, max, { text: 'Strong!' }).expect(201)).body;
      const second = (await call('post', `/social/posts/${post}/comments`, leo, { text: 'Thanks', parentId: first.id }).expect(201)).body;
      await call('post', `/social/posts/${post}/comments`, max, { text: 'Next week more', parentId: second.id }).expect(201);
      const { body } = await call('get', `/social/posts/${post}`, zoe).expect(200);
      expect(body.thread).toHaveLength(1);
      expect(body.thread[0].replies).toHaveLength(2);
      await call('delete', `/social/comments/${first.id}`, zoe).expect(404);
      await call('delete', `/social/posts/${post}`, zoe).expect(404);
    });

    it('decides who writes, follows and comments', async () => {
      await set(leo, { messagesFrom: 'FOLLOWERS', commentsFrom: 'FOLLOWERS' });
      await write(zoe, leo).expect(403);
      await call('post', `/social/posts/${post}/comments`, zoe, { text: 'hey' }).expect(403);
      await call('post', `/social/posts/${post}/comments`, max, { text: 'hey' }).expect(201);
      await set(leo, { commentsFrom: 'NO_ONE', followsFrom: 'NO_ONE' });
      await call('post', `/social/posts/${post}/comments`, max, { text: 'hey' }).expect(403);
      await call('post', `/social/follow/${leo.id}`, zoe).expect(403);
      await set(leo, { messagesFrom: 'EVERYONE', commentsFrom: 'EVERYONE', followsFrom: 'ASK' });
      expect((await call('post', `/social/follow/${leo.id}`, zoe).expect(201)).body.following).toBe('PENDING');
      // Open again: everybody who was waiting comes in.
      await set(leo, { isPublic: true, followsFrom: 'EVERYONE' });
      expect((await call('get', `/social/people/${leo.id}`, zoe).expect(200)).body.relation.following).toBe('ACCEPTED');
    });

    it('can restrict somebody: I still follow them, they cannot write or comment', async () => {
      await call('post', `/social/restrict/${max.id}`, leo).expect(201);
      await write(max, leo).expect(403);
      await call('post', `/social/posts/${post}/comments`, max, { text: 'hey' }).expect(403);
      await write(leo, max).expect(201);
      await call('delete', `/social/restrict/${max.id}`, leo).expect(200);
      await write(max, leo).expect(201);
    });

    it('disappears for somebody who is blocked', async () => {
      await call('post', `/messages/block/${max.id}`, leo).expect(201);
      await call('get', `/social/people/${leo.id}`, max).expect(404);
      await call('get', `/social/posts/${post}`, max).expect(404);
      await call('post', `/social/follow/${leo.id}`, max).expect(404);
      await write(max, leo).expect(403);
      expect((await call('get', '/social/people?q=leo', max).expect(200)).body).toHaveLength(0);
      expect(JSON.stringify((await call('get', `/social/posts/${post}`, zoe)).body)).toContain('Strong!');
      expect(JSON.stringify((await call('get', `/social/posts/${post}`, leo)).body)).not.toContain('Strong!');
      await call('delete', `/messages/block/${max.id}`, leo).expect(200);
      expect((await call('get', `/social/people/${leo.id}`, max).expect(200)).body.relation.following).toBeNull();
    });

    it('takes a report once, and only an admin reads it', async () => {
      await call('post', '/social/reports', zoe, { postId: post, reason: 'spam' }).expect(201);
      await call('post', '/social/reports', zoe, { postId: post, reason: 'spam' }).expect(201);
      expect(await prisma.report.count({ where: { postId: post } })).toBe(1);
      await call('get', '/social/reports', zoe).expect(403);
    });
  });

  it('finds nobody by email, and nobody who is private and closed', async () => {
    expect((await call('get', '/social/people?q=social.dev', max).expect(200)).body).toHaveLength(0);
    expect((await call('get', '/social/people?q=mia', max).expect(200)).body).toHaveLength(1);
    await set(mia, { followsFrom: 'NO_ONE' });
    expect((await call('get', '/social/people?q=mia', max).expect(200)).body).toHaveLength(0);
    await set(mia, { followsFrom: 'EVERYONE' });
  });

  describe('a group', () => {
    const invite = (group: string, who: Person, by: Person) => call('post', `/messages/groups/${group}/invite`, by, { inviteeId: who.id });
    const answer = async (who: Person) => {
      const { body } = await call('get', `/messages/invitations/${who.id}`, who).expect(200);
      return call('patch', `/messages/invitations/${body[0].id}/respond`, who, { status: 'ACCEPTED' });
    };

    it('only takes people who said yes, and a coach only with their own clients', async () => {
      await set(mia, { isPublic: true });
      const id = (await call('post', '/messages/groups', mia, { name: 'Early birds' }).expect(201)).body.id;
      await invite(id, coach, mia).expect(201);
      await call('get', `/messages/conversation/${coach.id}/group/${id}`, coach).expect(400); // invited is not inside
      await call('post', `/social/follow/${leo.id}`, mia).expect(201);
      await invite(id, leo, mia).expect(201); // also a client of cora
      await write(zoe, mia).expect(201);
      await invite(id, zoe, mia).expect(400); // not a client of cora
      await (await answer(coach)).status;
      await call('get', `/messages/conversation/${coach.id}/group/${id}`, coach).expect(200);

      const group = (await call('get', `/messages/groups/${id}`, mia).expect(200)).body;
      expect(group.members.some((m: { user: { id: string } }) => m.user.id === mia.id)).toBe(true);
      expect(JSON.stringify(group)).not.toContain('@'); // no emails
      await call('get', `/messages/groups/${id}`, zoe).expect(404); // not a member
      const other = (await call('post', '/messages/groups', mia, { name: 'Friends' }).expect(201)).body.id;
      await invite(other, zoe, mia).expect(201);
      await invite(other, coach, mia).expect(400); // zoe does not have this coach
      await call('delete', `/messages/groups/${id}/members/${coach.id}`, coach).expect(200); // everybody can leave
    });

    it('counts what is new, until it was read', async () => {
      const id = (await call('post', '/messages/groups', zoe, { name: 'Run club' }).expect(201)).body.id;
      await write(leo, zoe).catch(() => undefined);
      await prisma.chatGroupMember.create({ data: { groupId: id, userId: leo.id, status: 'ACCEPTED' } });
      await call('post', `/messages/send/${zoe.id}`, zoe, { groupId: id, content: '6 am?' }).expect(201);
      const chat = async () => (await call('get', `/messages/conversations/${leo.id}`, leo).expect(200)).body.find((c: { id: string }) => c.id === id);
      expect(await chat()).toMatchObject({ unreadCount: 1, lastMessage: 'zoe: 6 am?', muted: false });
      await call('patch', `/messages/read-all/${leo.id}`, leo, { groupId: id }).expect(200);
      await call('post', '/messages/mute', leo, { groupId: id }).expect(201);
      expect(await chat()).toMatchObject({ unreadCount: 0, muted: true });
    });
  });

  it('sends no notification from a chat that is muted', async () => {
    const count = () => prisma.notification.count({ where: { userId: leo.id, type: 'NEW_MESSAGE' } });
    await call('post', '/messages/mute', leo, { otherUserId: zoe.id }).expect(201);
    const before = await count();
    await write(zoe, leo).expect(201);
    expect(await count()).toBe(before);
    await call('post', '/messages/mute', leo, { otherUserId: zoe.id, on: false }).expect(201);
    await write(zoe, leo).expect(201);
    expect(await count()).toBe(before + 1);
  });

  describe('files', () => {
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
    const send = (who: Person, name: string, data: Buffer, path = '/uploads') => request(app.getHttpServer()).post(path).set('Authorization', `Bearer ${who.token}`).attach('file', data, name);

    it('refuses what is not really a photo or a document', async () => {
      await send(zoe, 'photo.png', Buffer.from('<script>alert(1)</script>')).expect(400);
      await send(zoe, 'page.html', Buffer.from('<html></html>')).expect(400);
      await send(zoe, 'run.exe', Buffer.from('MZ')).expect(400);
      await send(zoe, 'plan.pdf', Buffer.from('%PDF-1.7'), '/uploads/avatar').expect(400);
    });

    it('sends your own file once, and deletes it with the message', async () => {
      const file = (await send(zoe, 'squat.png', png).expect(201)).body;
      expect(file).toMatchObject({ name: 'squat.png', type: 'image/png' });
      await write(leo, zoe, { uploadId: file.id, content: '' }).expect(400);
      const message = (await write(zoe, leo, { uploadId: file.id, content: '' }).expect(201)).body;
      expect(message.upload.file).toBe(file.file);
      await write(zoe, leo, { uploadId: file.id, content: '' }).expect(400);
      await write(zoe, leo, { content: '' }).expect(400);
      expect(existsSync(join(UPLOADS, file.file))).toBe(true);
      await call('delete', `/messages/${message.id}`, zoe).expect(200);
      expect(existsSync(join(UPLOADS, file.file))).toBe(false);
    });

    it('replaces the profile photo and removes the old one', async () => {
      const one = (await send(zoe, 'a.png', png, '/uploads/avatar').expect(201)).body.avatar;
      const two = (await send(zoe, 'b.png', png, '/uploads/avatar').expect(201)).body.avatar;
      expect(two).not.toBe(one);
      expect(existsSync(join(UPLOADS, one.replace('/files/', '')))).toBe(false);
      await call('delete', '/uploads/avatar', zoe).expect(200);
      expect(existsSync(join(UPLOADS, two.replace('/files/', '')))).toBe(false);
    });
  });

  describe('the leaderboard', () => {
    const board = async (who: Person, query: string) => (await call('get', `/social/leaderboard?${query}`, who).expect(200)).body.rows.map((r: { id: string }) => r.id);

    it('shows a coach only their own clients', async () => {
      expect((await board(coach, 'scope=clients')).sort()).toEqual([mia.id, leo.id].sort());
      expect(await board(rival, 'scope=clients')).toEqual([]);
      await call('get', '/social/leaderboard?scope=clients', mia).expect(403);
    });

    it('puts only people who joined on the board of everyone, and never a minor', async () => {
      expect(await board(zoe, 'scope=everyone')).not.toContain(leo.id);
      await set(leo, { onLeaderboard: true, gender: 'MAN', birthYear: new Date().getFullYear() - 30 });
      expect(await board(zoe, 'scope=everyone&age=25-34&gender=MAN')).toContain(leo.id);
      expect(await board(zoe, 'scope=everyone&age=35-44')).not.toContain(leo.id);
      const young = await set(leo, { birthYear: new Date().getFullYear() - 15, onLeaderboard: true });
      expect(young.body.onLeaderboard).toBe(false);
      expect(await board(zoe, 'scope=everyone')).not.toContain(leo.id);
      await set(leo, { birthYear: new Date().getFullYear() - 30 });
    });

    it('never tells weight, height or age', async () => {
      const { body } = await call('get', '/social/leaderboard?scope=clients', coach).expect(200);
      expect(Object.keys(body.rows[0]).sort()).toEqual(['avatar', 'fullName', 'id', 'me', 'minutes', 'place', 'points', 'username', 'workouts']);
    });

    it('gives the same points for the same effort, whatever the body', async () => {
      const [light, heavy] = [await person('lina', 'USER'), await person('hank', 'USER')];
      for (const [who, weight, height] of [[light, 55, 165], [heavy, 130, 175]] as const) await prisma.biometricLog.create({ data: { userId: who.id, weight, height } });
      expect((await train(light, 40)).effort).toBe((await train(heavy, 90)).effort);
    });
  });

  describe('a challenge', () => {
    const challenge = (by: Person, to: Person, more: object = {}) => call('post', '/social/challenges', by, { userId: to.id, exerciseId, goal: 'HEAVIEST', ...more });

    it('goes to somebody you follow, hides the first result, and has one winner', async () => {
      await challenge(rival, leo).expect(403);
      await call('post', `/social/follow/${leo.id}`, zoe);
      const { body } = await challenge(zoe, leo, { fair: false }).expect(201);
      await call('post', `/social/challenges/${body.id}/accept`, zoe).expect(404);
      await call('post', `/social/challenges/${body.id}/result`, zoe, { reps: 1, weight: 60 }).expect(404);
      await call('post', `/social/challenges/${body.id}/accept`, leo).expect(201);
      await call('post', `/social/challenges/${body.id}/result`, zoe, { reps: 1, weight: 60 }).expect(201);
      const waiting = (await call('get', '/social/challenges', leo).expect(200)).body[0];
      expect(waiting).toMatchObject({ theyDid: true, theirs: null, won: null });
      await call('post', `/social/challenges/${body.id}/result`, zoe, { reps: 1, weight: 90 }).expect(400);
      const end = (await call('post', `/social/challenges/${body.id}/result`, leo, { reps: 1, weight: 80 }).expect(201)).body;
      expect(end).toMatchObject({ status: 'FINISHED', won: 'me', theirs: { weight: 60 } });
      await call('get', '/social/challenges', max).expect(200).expect([]);
    });

    it('needs a number of reps when it is about being fast', async () => {
      await challenge(zoe, leo, { goal: 'FASTEST' }).expect(400);
      await challenge(zoe, leo, { goal: 'FASTEST', target: 20 }).expect(201);
    });
  });
});
