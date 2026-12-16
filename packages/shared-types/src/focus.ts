/** What a workout is mostly about. Each one has its own photo, `<focus>.webp` in packages/media/photos. */
export const FOCUS = {
  legs: 'Legs',
  deadlift: 'Deadlift',
  pushup: 'Chest',
  push: 'Press',
  shoulders: 'Shoulders',
  pull: 'Back',
  arms: 'Arms',
  core: 'Core',
  cardio: 'Cardio',
  kettlebell: 'Power',
  full: 'Full body',
} as const;
export type Focus = keyof typeof FOCUS;

const MOVES: Record<Exclude<Focus, 'full'>, string[]> = {
  legs: ['squat', 'lunge', 'step-up', 'leg-press', 'leg-extension', 'leg-curl', 'calf-raise', 'hip-thrust'],
  deadlift: ['deadlift', 'good-morning', 'back-extension'],
  pushup: ['bench-press', 'incline-press', 'push-up', 'dip', 'fly', 'pullover'],
  push: ['overhead-press'],
  shoulders: ['lateral-raise', 'front-raise', 'rear-fly', 'upright-row', 'shrug'],
  pull: ['row', 'pull-up', 'pulldown'],
  arms: ['curl', 'preacher-curl', 'wrist-curl', 'pushdown', 'kickback', 'overhead-extension', 'skullcrusher'],
  core: ['crunch', 'leg-raise', 'hanging-leg-raise', 'plank', 'rollout', 'russian-twist', 'side-bend'],
  cardio: ['run', 'bike', 'jump', 'box-jump', 'mountain-climber'],
  kettlebell: ['swing', 'clean', 'clean-press', 'carry'],
};
const OF_MOVE = new Map(Object.entries(MOVES).flatMap(([focus, moves]) => moves.map((move) => [move, focus as Focus] as const)));

/** The first exercise decides when two are equal: a workout starts with the most important lift. */
export function focusOf(moves: (string | null | undefined)[]): Focus {
  const counted = new Map<Focus, number>();
  for (const move of moves) {
    const focus = move && OF_MOVE.get(move);
    if (focus) counted.set(focus, (counted.get(focus) ?? 0) + 1);
  }
  const [best] = [...counted].sort((a, b) => b[1] - a[1]);
  return best ? best[0] : 'full';
}
