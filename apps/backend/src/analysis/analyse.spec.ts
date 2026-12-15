import { analyse, oneRepMax, SessionFact } from './analyse';

const DAY = 86_400_000;
const now = new Date('2026-12-15T18:00:00Z');
const set = (reps: number, weight: number, more = {}) => ({ done: true, timed: false, reps, weight, durationSec: 40, restSec: 90, ...more });
const session = (daysAgo: number, exercises: Partial<SessionFact['exercises'][number]>[]): SessionFact => ({
  startedAt: new Date(now.getTime() - daysAgo * DAY - 3_600_000),
  completedAt: new Date(now.getTime() - daysAgo * DAY),
  exercises: exercises.map((e) => ({ id: 'bench', name: 'Bench press', force: 'push', primary: ['chest'], secondary: ['triceps'], sets: [set(5, 100)], ...e })),
});
const MUSCLES = [{ id: 'chest', name: 'Chest' }, { id: 'triceps', name: 'Triceps' }, { id: 'lats', name: 'Lats' }];

describe('analyse', () => {
  it('does not count sets that were skipped, or the weight of a plank', () => {
    const { weeks, total } = analyse([session(1, [{ sets: [set(5, 100), set(5, 100, { done: false })] }, { id: 'plank', sets: [set(1, 20, { timed: true })] }])], MUSCLES, 1, now);
    expect(weeks.at(-1)).toMatchObject({ sessions: 1, sets: 2, volume: 500, minutes: 60 });
    expect(total.volume).toBe(500);
  });

  it('gives a helping muscle half a set', () => {
    const { muscles } = analyse([session(2, [{ sets: [set(5, 100), set(5, 100)] }])], MUSCLES, 1, now);
    expect(muscles.map((m) => [m.name, m.setsPerWeek])).toEqual([['Chest', 0.5], ['Triceps', 0.3], ['Lats', 0]]);
  });

  it('keeps the streak while this week is still empty, and ends it at a week without training', () => {
    expect(analyse([session(8, [{}]), session(15, [{}])], MUSCLES, 2, now).streak).toBe(2);
    expect(analyse([session(1, [{}]), session(16, [{}])], MUSCLES, 2, now).streak).toBe(1);
    expect(analyse([], MUSCLES, 0, now).streak).toBe(0);
  });

  it('follows strength with the best set of each day', () => {
    const { strength } = analyse([session(20, [{}]), session(3, [{ sets: [set(5, 90), set(5, 110)] }])], MUSCLES, 2, now);
    expect(strength[0].points.map((p) => p.weight)).toEqual([100, 110]);
    expect(strength[0].change).toBe(10);
    expect(oneRepMax(100, 1)).toBe(100);
  });

  it('answers for somebody who never trained', () => {
    const empty = analyse([], MUSCLES, 0, now);
    expect(empty.time).toEqual({ set: null, rest: null, workout: null });
    expect(empty.advice).toHaveLength(1);
  });
});
