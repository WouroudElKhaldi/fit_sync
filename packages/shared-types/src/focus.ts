import type { MoveName } from './moves';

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

const MOVES: Record<Exclude<Focus, 'full'>, MoveName[]> = {
  legs: ['squat', 'front-squat', 'air-squat', 'goblet-squat', 'dumbbell-squat', 'hack-squat', 'lunge', 'split-squat', 'step-up', 'leg-press', 'leg-extension', 'leg-curl', 'seated-leg-curl', 'calf-raise', 'seated-calf-raise', 'hip-thrust', 'glute-bridge', 'glute-kickback', 'leg-swing', 'side-leg-raise'],
  deadlift: ['deadlift', 'stiff-deadlift', 'good-morning', 'back-extension'],
  pushup: ['bench-press', 'incline-press', 'decline-press', 'floor-press', 'chest-press', 'push-up', 'incline-push-up', 'decline-push-up', 'dip', 'fly', 'incline-fly', 'cable-crossover', 'pec-deck', 'pullover'],
  push: ['overhead-press', 'seated-press'],
  shoulders: ['lateral-raise', 'seated-lateral-raise', 'front-raise', 'rear-fly', 'incline-rear-fly', 'reverse-pec-deck', 'face-pull', 'upright-row', 'shrug'],
  pull: ['row', 'one-arm-row', 'incline-row', 'seated-row', 'high-row', 'inverted-row', 'pull-up', 'pulldown', 'straight-arm-pulldown'],
  arms: ['curl', 'hammer-curl', 'seated-curl', 'incline-curl', 'concentration-curl', 'preacher-curl', 'wrist-curl', 'pushdown', 'kickback', 'one-arm-kickback', 'overhead-extension', 'seated-extension', 'skullcrusher', 'bench-dip'],
  core: ['crunch', 'ball-crunch', 'decline-crunch', 'cable-crunch', 'bicycle-crunch', 'leg-raise', 'hanging-leg-raise', 'plank', 'side-plank', 'bird-dog', 'superman', 'rollout', 'russian-twist', 'wood-chop', 'side-bend'],
  cardio: ['run', 'treadmill', 'bike', 'rowing-machine', 'jump', 'jump-rope', 'box-jump', 'mountain-climber', 'sled-push'],
  kettlebell: ['swing', 'clean', 'clean-press', 'carry'],
};
const OF_MOVE = new Map<string, Focus>(Object.entries(MOVES).flatMap(([focus, moves]) => moves.map((move) => [move, focus as Focus] as const)));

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

interface Coverable { image?: { url: string; small: string } | null; move?: string | null; equipment?: string | null }
/** What a plan looks like: the first of its own exercises with a photo, else the first one with a moving figure. Never a photo of something that is not in the plan. */
export function coverOf<T extends Coverable>(exercises: T[]): { image?: T['image']; move?: string | null; equipment?: string | null } {
  const photo = exercises.find((e) => e.image);
  if (photo) return { image: photo.image };
  const figure = exercises.find((e) => e.move);
  return figure ? { move: figure.move, equipment: figure.equipment } : {};
}
