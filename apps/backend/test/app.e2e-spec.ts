import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { prisma, Role } from '@fitsync/database';
import { randomUUID, scryptSync } from 'crypto';
import type { AddressInfo, Server } from 'net';
import { io, Socket } from 'socket.io-client';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { AuthService } from '../src/auth/auth.service';
import { newCode } from '../src/auth/one-time-code';
import { hashPassword } from '../src/auth/passwords';
import { Mailer } from '../src/common/mailer';
import { SeederService } from '../src/seeder/seeder.service';

if (!/_test(\?|$)/.test(process.env.DATABASE_URL ?? '')) {
  throw new Error('These tests delete everything: use a database ending in _test');
}

type Person = { id: string; token: string };
const PASSWORD = 'correct horse';
const mails: { to: string; text: string }[] = [];
const lastCode = (to: string) =>
  /\d{6}/.exec(mails.filter((m) => m.to === to).at(-1)?.text ?? '')?.[0] ?? '';

describe('FitSync API', () => {
  let app: INestApplication<App>;
  let admin: Person, coach: Person, rival: Person, athlete: Person, stranger: Person;
  let exerciseId: string;

  const call = (
    method: 'get' | 'post' | 'patch' | 'delete',
    path: string,
    who?: Person,
    body?: object,
  ) => {
    const r = request(app.getHttpServer())[method](path);
    if (who) void r.set('Authorization', `Bearer ${who.token}`);
    return r.send(body);
  };
  const signIn = async (email: string, password = PASSWORD) => {
    const { body } = await call('post', '/auth/login', undefined, { email, password }).expect(200);
    return { id: body.user.id, token: body.token } as Person;
  };
  const person = async (name: string, role: Role, trainerId?: string) => {
    const email = `${name}@test.dev`;
    await prisma.user.create({
      data: {
        email, username: name, fullName: name, role, trainerId, isVerified: true,
        passwordHash: await hashPassword(PASSWORD),
        trainerProfile: role === 'TRAINER' ? { create: {} } : undefined,
      },
    });
    return signIn(email);
  };
  const plan = (clientId: string) => ({
    title: 'Leg day',
    clientId,
    exercises: [{
      exerciseId, orderIndex: 1,
      sets: [
        { setIndex: 1, expectedReps: 5, expectedWeight: 100 },
        { setIndex: 2, expectedReps: 5, expectedWeight: 100 },
      ],
    }],
  });

  beforeAll(async () => {
    await prisma.user.deleteMany();
    await prisma.exercise.deleteMany();
    await prisma.libraryState.deleteMany();
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(Mailer)
      .useValue({ send: (m: { to: string; text: string }) => Promise.resolve(Boolean(mails.push(m))) })
      .overrideProvider(SeederService)
      .useValue({})
      .compile();
    app = module.createNestApplication();
    await app.listen(0);
    exerciseId = (await prisma.exercise.create({ data: { name: 'Squat', steps: [] } })).id;
    admin = await person('admin', 'ADMIN');
    coach = await person('coach', 'TRAINER');
    rival = await person('rival', 'TRAINER');
    athlete = await person('athlete', 'USER', coach.id);
    stranger = await person('stranger', 'USER');
  });
  afterAll(async () => {
    await app?.close();
    await prisma.$disconnect();
  });

  describe('signing in', () => {
    it('refuses every kind of made-up token', async () => {
      const forged = [undefined, `mock-jwt-token-${admin.id}`, 'x.y.z',
        `${Buffer.from('{"alg":"none"}').toString('base64url')}.${Buffer.from(JSON.stringify({ sub: admin.id, v: 0 })).toString('base64url')}.`];
      for (const token of forged) {
        await call('get', '/users', token ? { id: '', token } : undefined).expect(401);
      }
    });

    it('does not let anyone register as an admin or read their code', async () => {
      const body = { email: 'evil@test.dev', username: 'evil', password: PASSWORD, fullName: 'Evil' };
      await call('post', '/auth/register', undefined, { ...body, role: 'ADMIN' }).expect(400);
      const res = await call('post', '/auth/register', undefined, body).expect(201);
      expect(JSON.stringify(res.body)).not.toContain(lastCode('evil@test.dev'));
      await call('post', '/auth/verify', undefined, { email: body.email, code: '123456' }).expect(400);
      await call('post', '/auth/verify', undefined, { email: body.email, code: lastCode(body.email) }).expect(200);
      await signIn(body.email);
    });

    it('resets a password once, and signs the old sessions out', async () => {
      const email = 'stranger@test.dev';
      const res = await call('post', '/auth/forgot-password', undefined, { email }).expect(200);
      const unknown = await call('post', '/auth/forgot-password', undefined, { email: 'nobody@test.dev' }).expect(200);
      expect(res.body).toEqual(unknown.body);
      const reset = { email, code: lastCode(email), newPassword: 'a new password' };
      await call('post', '/auth/reset-password', undefined, reset).expect(200);
      await call('post', '/auth/reset-password', undefined, reset).expect(400);
      await call('get', `/users/${stranger.id}`, stranger).expect(401);
      stranger = await signIn(email, 'a new password');
    });
  });

  it('stops accepting a code after five wrong tries', async () => {
    const email = 'rival@test.dev';
    const { code, hash, expiresAt } = newCode(email);
    await prisma.user.update({
      where: { email },
      data: { resetPasswordCode: hash, resetPasswordExpiresAt: expiresAt, resetPasswordAttempts: 5 },
    });
    await expect(
      app.get(AuthService).resetPassword({ email, code, newPassword: 'guessed it' }),
    ).rejects.toThrow('wrong or has expired');
  });

  it('moves an old account to a safer password the first time it signs in', async () => {
    const old = scryptSync(PASSWORD, 'fitsync-secure-salt-2026', 64).toString('hex');
    const email = 'old@test.dev';
    await prisma.user.create({ data: { email, username: 'old', fullName: 'Old', isVerified: true, passwordHash: old } });
    await app.get(AuthService).login({ email, password: PASSWORD });
    const { passwordHash } = await prisma.user.findUniqueOrThrow({ where: { email } });
    expect(passwordHash).toMatch(/^scrypt\$/);
    await app.get(AuthService).login({ email, password: PASSWORD });
    await expect(app.get(AuthService).login({ email, password: 'nope' })).rejects.toThrow();
  });

  describe('who sees what', () => {
    it('keeps an athlete’s data between them, their trainer and the admin', async () => {
      for (const path of [`/users/${athlete.id}`, `/biometrics/${athlete.id}/history`, `/biometrics/${athlete.id}/prs`,
        `/workouts/plans/client/${athlete.id}`, `/workouts/plans/analytics/${athlete.id}`, `/workouts/sessions/history/${athlete.id}`]) {
        for (const who of [athlete, coach, admin]) await call('get', path, who).expect(200);
        for (const who of [rival, stranger]) await call('get', path, who).expect(403);
      }
    });

    it('never returns passwords or codes', async () => {
      const { body } = await call('get', `/users/${athlete.id}`, admin).expect(200);
      expect(Object.keys(body)).not.toEqual(expect.arrayContaining(['passwordHash']));
      expect(JSON.stringify(body)).not.toMatch(/scrypt|resetPassword|verificationCode|tokenVersion/);
    });

    it('lets nobody act as somebody else', async () => {
      await call('patch', `/users/${athlete.id}?callerId=${admin.id}`, stranger, { fullName: 'Hacked' }).expect(403);
      await call('delete', `/users/${athlete.id}`, stranger).expect(403);
      await call('post', `/messages/send/${coach.id}`, stranger, { receiverId: athlete.id, content: 'hi' }).expect(403);
      await call('get', `/messages/conversation/${athlete.id}?with=${coach.id}`, stranger).expect(403);
      await call('get', `/notifications/${athlete.id}`, stranger).expect(403);
      await call('get', `/trainers/clients?trainerId=${coach.id}`, rival).expect(403);
      await call('post', `/users/${athlete.id}/assign-trainer`, rival, { trainerId: rival.id }).expect(403);
      await call('get', '/users', coach).expect(403);
      await call('post', '/exercises', coach, { name: 'x' }).expect(403);
    });

    it('does not let people give themselves a role, and keeps one admin', async () => {
      const { body } = await call('patch', `/users/${stranger.id}`, stranger, { role: 'ADMIN' }).expect(200);
      expect(body.role).toBe('USER');
      await call('delete', `/users/${admin.id}`, admin).expect(409);
      await call('patch', `/users/${admin.id}`, admin, { role: 'USER' }).expect(409);
    });
  });

  it('counts each athlete’s rating once, and only for their own trainer', async () => {
    await call('post', `/trainer-profiles/${coach.id}/rate`, stranger, { rating: 1 }).expect(403);
    await call('post', `/trainer-profiles/${coach.id}/rate`, athlete, { rating: 2 }).expect(201);
    const { body } = await call('post', `/trainer-profiles/${coach.id}/rate`, athlete, { rating: 5 }).expect(201);
    expect(body).toMatchObject({ rating: 5, reviewCount: 1 });
  });

  describe('training', () => {
    it('follows a plan from the trainer to the feedback', async () => {
      await call('post', '/workouts/plans', rival, plan(athlete.id)).expect(403);
      const created = await call('post', '/workouts/plans', coach, plan(athlete.id)).expect(201);
      const id: string = created.body.plan.id;
      expect(created.body.plan.createdById).toBe(coach.id);
      await call('get', `/workouts/plans/${id}`, rival).expect(403);
      await call('patch', `/workouts/plans/${id}`, athlete, { title: 'Easy day' }).expect(403);
      await call('patch', `/workouts/plans/${id}`, coach, { title: 'Heavy legs', exercises: plan(athlete.id).exercises }).expect(200);

      await call('post', '/workouts/sessions/start', coach, { workoutPlanId: id }).expect(403);
      const started = await call('post', '/workouts/sessions/start', athlete, { workoutPlanId: id }).expect(201);
      await call('post', '/workouts/sessions/start', athlete, { workoutPlanId: id }).expect(409);
      const [first] = started.body.workoutPlan.exercises[0].sets;

      await call('patch', `/workouts/sessions/set/${first.id}`, stranger, { status: 'COMPLETED' }).expect(404);
      await call('patch', `/workouts/sessions/set/${first.id}`, athlete, { actualReps: 4, status: 'MODIFIED' }).expect(200);
      // Changing the exercises now would erase the set that was just logged.
      await call('patch', `/workouts/plans/${id}`, coach, { exercises: [] }).expect(409);

      const done = await call('post', `/workouts/sessions/${started.body.id}/complete`, athlete, {}).expect(201);
      expect(done.body.totalVolume).toBe(400); // the set that was never done does not count
      await call('post', `/workouts/sessions/${started.body.id}/complete`, athlete, {}).expect(409);
      await call('patch', `/workouts/sessions/set/${first.id}`, athlete, { actualReps: 99 }).expect(404);

      await call('patch', `/workouts/sessions/${started.body.id}/feedback`, athlete, { trainerRating: 5 }).expect(403);
      await call('patch', `/workouts/sessions/${started.body.id}/feedback`, coach, { trainerRating: 5 }).expect(200);
    });

    it('opens a plan for someone it was sent to in a chat', async () => {
      const { body } = await call('post', '/workouts/plans', coach, plan(coach.id)).expect(201);
      await call('get', `/workouts/plans/${body.plan.id}`, athlete).expect(403);
      await call('post', `/messages/send/${coach.id}`, coach, { receiverId: athlete.id, content: 'try this', workoutPlanId: body.plan.id }).expect(201);
      await call('get', `/workouts/plans/${body.plan.id}`, athlete).expect(200);
    });
  });

  describe('a phone without internet', () => {
    it('sends a whole workout afterwards, twice, and it counts once', async () => {
      const id = randomUUID();
      const body = { ...plan(athlete.id), id, title: 'Offline legs' };
      await call('post', '/workouts/plans', athlete, body).expect(201);
      await call('post', '/workouts/plans', athlete, body).expect(201);
      const { body: saved } = await call('get', `/workouts/plans/${id}`, athlete).expect(200);
      const [one, two] = saved.exercises[0].sets;
      const startedAt = new Date(Date.now() - 50 * 60_000).toISOString();
      const first = { id: one.id, status: 'COMPLETED', actualReps: 5, actualWeight: 120, durationSec: 41, restSec: null };
      const workout = { planId: id, startedAt, sets: [first] };

      await call('post', '/workouts/sessions/sync', stranger, workout).expect(403);
      await call('post', '/workouts/sessions/sync', athlete, workout).expect(201);
      const finished = { ...workout, completedAt: new Date(Date.now() + 9e9).toISOString(), sets: [first, { id: two.id, status: 'MODIFIED', actualReps: 3, actualWeight: 125, durationSec: 38, restSec: 120 }] };
      const { body: done } = await call('post', '/workouts/sessions/sync', athlete, finished).expect(201);
      expect(done.totalVolume).toBe(975);
      expect(new Date(done.completedAt).getTime()).toBeLessThanOrEqual(Date.now()); // a wrong phone clock
      expect(done.records).toMatchObject([{ weight: 125, reps: 3 }]);
      expect(done.loggedSets[1]).toMatchObject({ durationSec: 38, restSec: 120 });

      const again = await call('post', '/workouts/sessions/sync', athlete, { ...finished, sets: [{ ...first, actualReps: 99 }] }).expect(201);
      expect(again.body.totalVolume).toBe(975);
      expect(again.body.loggedSets[0].actualReps).toBe(5);
    });

    it('cannot write into the sets of somebody else', async () => {
      const mine = (await call('post', '/workouts/plans', athlete, plan(athlete.id)).expect(201)).body.plan;
      const theirs = (await call('post', '/workouts/plans', stranger, plan(stranger.id)).expect(201)).body.plan;
      const set = theirs.exercises[0].sets[0];
      await call('post', '/workouts/sessions/sync', athlete, { planId: mine.id, startedAt: new Date().toISOString(), sets: [{ id: set.id, status: 'COMPLETED', actualReps: 1, actualWeight: 1 }] }).expect(201);
      const { body } = await call('get', `/workouts/plans/${theirs.id}`, stranger).expect(200);
      expect(body.exercises[0].sets[0].status).toBe('PENDING');
    });

    it('shows the analysis to the athlete and the trainer only', async () => {
      const { body } = await call('get', `/analysis/${athlete.id}`, coach).expect(200);
      expect(body.weeks).toHaveLength(12);
      expect(body.time.set).toBeGreaterThan(0);
      await call('get', `/analysis/${athlete.id}`, rival).expect(403);
    });
  });

  it('loads the exercise library once, and keeps what was there', async () => {
    const seeder = new SeederService();
    await seeder.loadLibrary();
    const count = await prisma.exercise.count();
    expect(count).toBeGreaterThan(1000);
    expect((await prisma.exercise.findUniqueOrThrow({ where: { id: exerciseId } })).name).toBe('Squat');
    const before = (await call('get', '/exercises/library/version', athlete).expect(200)).body.version;
    await seeder.loadLibrary();
    expect(await prisma.exercise.count()).toBe(count);
    const { body } = await call('get', '/exercises/library', athlete).expect(200);
    expect(body.version).toBe(before);
    expect(body.exercises).toHaveLength(count);
    const bench = body.exercises.filter((e: { family: string }) => e.family === 'bench-press');
    expect(new Set(bench.map((e: { equipmentId: string }) => e.equipmentId)).size).toBeGreaterThan(3);
  }, 120_000);

  describe('live chat', () => {
    const open: Socket[] = [];
    const connect = (token?: string) => {
      const { port } = (app.getHttpServer() as Server).address() as AddressInfo;
      const socket = io(`http://127.0.0.1:${port}`, { auth: { token }, transports: ['websocket'], reconnection: false });
      open.push(socket);
      return socket;
    };
    const next = <T,>(socket: Socket, event: string, ms = 4000) =>
      new Promise<T | null>((resolve) => {
        const timer = setTimeout(() => resolve(null), ms);
        socket.once(event, (data: T) => { clearTimeout(timer); resolve(data); });
      });
    afterAll(() => open.forEach((s) => s.disconnect()));

    it('throws out a connection without a real token', async () => {
      const socket = connect(`mock-jwt-token-${athlete.id}`);
      expect(await next(socket, 'disconnect')).toBe('io server disconnect');
    });

    it('delivers to the right person, under the real sender', async () => {
      const [a, c, s] = [connect(athlete.token), connect(coach.token), connect(stranger.token)];
      await Promise.all([next(a, 'connect'), next(c, 'connect'), next(s, 'connect')]);
      await new Promise((r) => setTimeout(r, 300)); // rooms are joined just after connecting
      s.emit('join_room', { conversationId: athlete.id });
      s.emit('register_user', { userId: athlete.id });
      const leaked = next(s, 'receive_message', 800);
      const received = next<{ senderId: string; content: string }>(a, 'receive_message');
      c.emit('send_message', { senderId: stranger.id, receiverId: athlete.id, content: 'Rest today' });
      expect(await received).toMatchObject({ senderId: coach.id, content: 'Rest today' });
      expect(await leaked).toBeNull();

      const refused = next<{ message: string }>(s, 'error');
      s.emit('send_message', { receiverId: athlete.id, content: 'spam' });
      expect((await refused)?.message).toBe('You cannot message this person');
    });
  });
});
