import { challengeScore, daysOf, effortOf, levelsOf, loadFactor, secondsOfSet, type WorkItem } from '@fitsync/shared-types';

const lift = (push: number | null): WorkItem => ({ category: 'Strength', move: 'squat', mechanic: 'compound', equipment: 'barbell', seconds: 3600, push });
const run: WorkItem = { category: 'Cardio', move: 'run', equipment: 'body-only', seconds: 1800 };
const small = { weight: 55, height: 165 };
const big = { weight: 130, height: 175 };

describe('points', () => {
  it('are the same for every body when the work is the same', () => {
    expect(effortOf([lift(0.8)], small)).toBe(effortOf([lift(0.8)], big));
    expect(effortOf([{ ...run, move: 'bike', equipment: 'cardio-machine' }], small)).toBe(effortOf([{ ...run, move: 'bike', equipment: 'cardio-machine' }], big));
  });

  it('count a heavier set, compared to your own best, for more', () => {
    expect(effortOf([lift(0.95)], small)).toBeGreaterThan(effortOf([lift(0.5)], small));
  });

  it('count carried weight a little, with a limit, and take nothing from light people', () => {
    expect(effortOf([run], big)).toBeGreaterThan(effortOf([run], small));
    expect(loadFactor({ weight: 300, height: 170 })).toBe(1.2);
    expect(loadFactor({ weight: 45, height: 175 })).toBe(1);
    expect(loadFactor({})).toBe(1);
  });

  it('do not grow while you wait', () => {
    expect(secondsOfSet({ reps: 10, durationSec: 40, restSec: 3600 })).toBe(220);
  });
});

describe('a challenge', () => {
  const heaviest = (weight: number, body: object, fair: boolean) => challengeScore('HEAVIEST', { reps: 1, weight, seconds: 0 }, body, { fair, ownBody: false });
  it('compares lifters of different size, or only the kilos', () => {
    expect(heaviest(80, small, true)).toBeGreaterThan(heaviest(100, big, true));
    expect(heaviest(160, big, true)).toBeGreaterThan(heaviest(80, small, true));
    expect(heaviest(80, small, false)).toBeLessThan(heaviest(100, big, false));
  });
  it('wants all the reps before it looks at the clock', () => {
    const fast = (reps: number, seconds: number) => challengeScore('FASTEST', { reps, weight: 0, seconds }, small, { fair: true, ownBody: true, target: 20 });
    expect(fast(19, 10)).toBe(0);
    expect(fast(20, 40)).toBeGreaterThan(fast(20, 50));
  });
});

it('makes a day brighter with more sets, exercises and muscles', () => {
  const at = (day: number) => new Date(2026, 11, day, 18);
  const days = daysOf([
    { at: at(1), sets: 3, exercises: ['a'], muscles: { chest: 3 } },
    { at: at(2), sets: 14, exercises: ['a', 'b', 'c', 'd'], muscles: { chest: 8, lats: 6, quads: 4 } },
    { at: at(2), sets: 4, exercises: ['a'], muscles: { chest: 4 } },
  ]);
  expect(days.get('2026-12-01')!.level).toBe(1);
  expect(days.get('2026-12-02')).toMatchObject({ sets: 18, exercises: 4, muscles: { chest: 12 }, level: 4 });
  expect(levelsOf({ chest: 12, lats: 6, abs: 0 })).toEqual({ chest: 4, lats: 2, abs: 0 });
});
