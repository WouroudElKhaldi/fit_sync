import { focusOf } from '@fitsync/shared-types';
import type { ImageSourcePropType } from 'react-native';
import type { Plan } from '../lib/types';

/** People cut out of their photo, with width / height. Who made the photos: packages/media/CREDITS.md */
export const ATHLETES = {
  press: { source: require('@fitsync/media/athletes/press.webp'), ratio: 0.863 },
  curls: { source: require('@fitsync/media/athletes/curls.webp'), ratio: 0.879 },
  barbell: { source: require('@fitsync/media/athletes/barbell.webp'), ratio: 0.579 },
  band: { source: require('@fitsync/media/athletes/band.webp'), ratio: 0.476 },
  kettlebell: { source: require('@fitsync/media/athletes/kettlebell.webp'), ratio: 0.502 },
  hammer: { source: require('@fitsync/media/athletes/hammer.webp'), ratio: 0.586 },
  /** Cut at the top of the photo: it has to touch the top of the stage */
  flex: { source: require('@fitsync/media/athletes/flex.webp'), ratio: 1.506 },
  swing: { source: require('@fitsync/media/athletes/swing.webp'), ratio: 1.022 },
} as const;
export type Athlete = keyof typeof ATHLETES;

export const PHOTOS = {
  legs: require('@fitsync/media/photos/legs.webp'),
  deadlift: require('@fitsync/media/photos/deadlift.webp'),
  pushup: require('@fitsync/media/photos/pushup.webp'),
  push: require('@fitsync/media/photos/push.webp'),
  shoulders: require('@fitsync/media/photos/shoulders.webp'),
  pull: require('@fitsync/media/photos/pull.webp'),
  arms: require('@fitsync/media/photos/arms.webp'),
  core: require('@fitsync/media/photos/core.webp'),
  cardio: require('@fitsync/media/photos/cardio.webp'),
  kettlebell: require('@fitsync/media/photos/kettlebell.webp'),
  full: require('@fitsync/media/photos/full.webp'),
  equipment: require('@fitsync/media/photos/equipment.webp'),
  coach: require('@fitsync/media/photos/coach.webp'),
} as const satisfies Record<string, ImageSourcePropType>;
export type Photo = keyof typeof PHOTOS;

export const photoOf = (plan: Pick<Plan, 'exercises'>): Photo => focusOf(plan.exercises.map((e) => e.exercise.move));
