import { BODY, type BodyView } from '@fitsync/shared-types';
import React from 'react';

const BOX: Record<BodyView, string> = { maleFront: '0 80 724 1330', maleBack: '724 80 724 1330', femaleFront: '-50 -10 734 1450', femaleBack: '756 -10 774 1450' };
const fillOf = (level: number) => (level <= 0 ? 'var(--figure-prop)' : `color-mix(in srgb, var(--color-primary) ${Math.round(35 + level * 65)}%, var(--figure-prop))`);

const BEHIND = ['triceps', 'upper-back', 'lower-back', 'hamstring', 'gluteal', 'trapezius', 'calves'];
/** The side where you see these parts best. */
export const sideOf = (parts: string[]) => (parts.some((p) => BEHIND.includes(p)) ? 'Back' : 'Front');

/** Front and back of the body. `levels` says how strongly each part lights up, from 0 to 1. */
const BodyMap: React.FC<{ levels: Record<string, number>; body?: 'male' | 'female'; label: string; side?: 'Front' | 'Back'; className?: string }> = ({ levels, body = 'female', label, side, className = 'h-72' }) => (
  <div role="img" aria-label={label} className={`flex justify-center gap-4 ${className}`}>
    {(side ? [`${body}${side}` as const] : ([`${body}Front`, `${body}Back`] as BodyView[])).map((view) => (
      <svg key={view} viewBox={BOX[view]} className="h-full">
        {BODY[view].map((part) => part.d.map((d, i) => <path key={part.slug + i} d={d} fill={part.slug === 'hair' ? 'var(--figure-back)' : fillOf(levels[part.slug] ?? 0)} />))}
      </svg>
    ))}
  </div>
);

export default BodyMap;
