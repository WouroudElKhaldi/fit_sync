import React from 'react';

const LIFTS = [
  { name: 'Back squat', plan: '3 × 8, 75 kg', sets: [8, 8, 8] },
  { name: 'Romanian deadlift', plan: '3 × 8, 62.5 kg', sets: [8, 8, 8] },
  { name: 'Leg press', plan: '3 × 8, 130 kg', sets: [8, 8, 6] },
];
const WEEKS = [52, 60, 58, 74, 100];

const Icon: React.FC<{ name: string; className?: string; filled?: boolean }> = ({ name, className = '', filled }) => (
  <span className={`material-symbols-outlined ${className}`} style={filled ? { fontVariationSettings: '"FILL" 1' } : undefined}>{name}</span>
);

/**
 * What the product does, next to the sign-in form: a finished workout, the progress, the coach's answer.
 * Always light on lilac, in both themes. Decoration only, so screen readers skip it.
 */
const AuthPreview: React.FC = () => (
  <div className="auth-preview" aria-hidden>
    <div className="relative z-10">
      <p className="text-[clamp(1.5rem,2.35vw,2.75rem)] font-bold whitespace-nowrap leading-[1.1] tracking-tight" style={{ fontStretch: '112%' }}>Plan the workout.<br />See what they really lifted.</p>
    </div>

    <div className="relative mt-[clamp(1.5rem,5vh,3rem)] w-full max-w-[34rem]">
      <section className="preview-card w-[min(100%,23rem)] p-5 pb-8">
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-full bg-[#e9e2ff] text-sm font-bold">MH</span>
          <span className="flex-1 leading-tight"><b className="block font-semibold">Lower body</b><span className="text-[#6b6674]">Maya, 55 minutes</span></span>
          <span className="rounded-full bg-[#dff3e8] px-2.5 py-1 text-xs font-semibold text-[#146c43]">Done</span>
        </div>
        <ul className="mt-4 flex flex-col gap-3">
          {LIFTS.map((lift) => (
            <li key={lift.name} className="flex items-center gap-3 border-t border-[#ece8f4] pt-3">
              <span className="min-w-0 flex-1 leading-tight"><b className="block truncate font-semibold">{lift.name}</b><span className="text-[#6b6674]">{lift.plan}</span></span>
              <span className="flex gap-1.5">
                {lift.sets.map((reps, i) => <span key={i} className={`flex size-8 items-center justify-center rounded-md text-xs font-bold tabular-nums ${reps < 8 ? 'bg-[#fbe7ca] text-[#8a5410]' : 'bg-[#ece6ff] text-[#5f3dc4]'}`}>{reps}</span>)}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="preview-card absolute -right-2 -top-10 hidden w-44 p-4 [animation-delay:120ms] xl:block">
        <span className="text-xs font-medium text-[#6b6674]">This week</span>
        <b className="block text-xl font-bold tracking-tight" style={{ fontStretch: '112%' }}>6.4 t lifted</b>
        <span className="mt-3 flex h-16 items-end gap-1.5">
          {WEEKS.map((height, i) => <span key={i} className={`flex-1 rounded-sm ${i === WEEKS.length - 1 ? 'bg-[#7b57e0]' : 'bg-[#d9ceff]'}`} style={{ height: `${height}%` }} />)}
        </span>
      </section>

      <section className="preview-card relative -mt-4 ml-auto w-[min(92%,20rem)] p-4 [animation-delay:240ms]">
        <span className="flex text-[#c47a1c]">{[1, 2, 3, 4, 5].map((i) => <Icon key={i} name="star" filled className="!text-[18px]" />)}</span>
        <p className="mt-1.5">“Strong session. Next week, add 2.5 kg to the squat.”</p>
        <span className="mt-1 block text-[#6b6674]">Your coach</span>
      </section>
    </div>
  </div>
);

export default AuthPreview;
