import React from 'react';
import { ATHLETES, type Athlete } from '../lib/media';
import { Wall, type Tone } from './Page';

const WEEKS = [52, 60, 58, 74, 100];

/** The wall next to the sign-in form, and above it on a phone. Decoration only, so screen readers skip it. */
const AuthPreview: React.FC<{ word: string; athlete: Athlete; tone: Tone }> = ({ word, athlete, tone }) => (
  <div className={`auth-preview tone tone-${tone}`} aria-hidden>
    <p className="absolute left-8 top-8 z-10 text-xl font-bold leading-tight max-lg:hidden">Plan the workout.<br />See what they really lifted.</p>
    <Wall as="span">{word}</Wall>
    <img className="stage-athlete" src={ATHLETES[athlete]} alt="" />
    <section className="preview-card absolute bottom-[34%] left-8 w-44 p-4 max-xl:hidden">
      <span className="font-medium">This week</span>
      <b className="figure mt-1 block !text-4xl">6.4 t</b>
      <span className="mt-3 flex h-16 items-end gap-1.5">
        {WEEKS.map((height, i) => <span key={i} className={`flex-1 rounded-md ${i === WEEKS.length - 1 ? 'bg-[#cdbfff]' : 'bg-white/20'}`} style={{ height: `${height}%` }} />)}
      </span>
    </section>
    <section className="preview-card absolute bottom-8 right-8 w-72 p-4 [animation-delay:200ms] max-lg:hidden">
      <p className="font-medium">“Strong session. Next week, add 2.5 kg to the squat.”</p>
      <span className="mt-1.5 block text-white/70">Your coach</span>
    </section>
  </div>
);

export default AuthPreview;
