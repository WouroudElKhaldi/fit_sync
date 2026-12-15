import curls from '../assets/photos/curls.webp';
import deadlift from '../assets/photos/deadlift.webp';
import rack from '../assets/photos/rack.webp';
import squat from '../assets/photos/squat.webp';

/** Where each photo came from: src/assets/photos/CREDITS.md. `focus` is the part that must stay visible. */
export const PHOTOS = {
  curls: { src: curls, focus: '50% 32%' },
  rack: { src: rack, focus: '50% 42%' },
  deadlift: { src: deadlift, focus: '50% 62%' },
  squat: { src: squat, focus: '50% 38%' },
} as const;

export type PhotoName = keyof typeof PHOTOS;
/** Every header shows a woman and a man. */
export const PARTNER: Record<PhotoName, PhotoName> = { curls: 'squat', rack: 'deadlift', deadlift: 'rack', squat: 'curls' };
