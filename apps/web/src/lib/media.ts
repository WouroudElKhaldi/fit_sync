import { focusOf, type Focus } from '@fitsync/shared-types';
import band from '@fitsync/media/athletes/band.webp';
import barbell from '@fitsync/media/athletes/barbell.webp';
import curls from '@fitsync/media/athletes/curls.webp';
import hammer from '@fitsync/media/athletes/hammer.webp';
import kettlebell from '@fitsync/media/athletes/kettlebell.webp';
import press from '@fitsync/media/athletes/press.webp';
import swing from '@fitsync/media/athletes/swing.webp';
import arms from '@fitsync/media/photos/arms.webp';
import cardio from '@fitsync/media/photos/cardio.webp';
import coach from '@fitsync/media/photos/coach.webp';
import core from '@fitsync/media/photos/core.webp';
import deadlift from '@fitsync/media/photos/deadlift.webp';
import full from '@fitsync/media/photos/full.webp';
import kettlebellPhoto from '@fitsync/media/photos/kettlebell.webp';
import legs from '@fitsync/media/photos/legs.webp';
import pull from '@fitsync/media/photos/pull.webp';
import push from '@fitsync/media/photos/push.webp';
import pushup from '@fitsync/media/photos/pushup.webp';
import shoulders from '@fitsync/media/photos/shoulders.webp';
import type { Plan } from './types';

/** People cut out of their photo. Who made the photos: packages/media/CREDITS.md */
export const ATHLETES = { band, barbell, curls, hammer, kettlebell, press, swing };
export type Athlete = keyof typeof ATHLETES;

export const PHOTOS: Record<Focus | 'coach', string> = { arms, cardio, coach, core, deadlift, full, kettlebell: kettlebellPhoto, legs, pull, push, pushup, shoulders };

export const photoOf = (plan: Pick<Plan, 'exercises'>) => PHOTOS[focusOf(plan.exercises.map((e) => e.exercise.move))];
