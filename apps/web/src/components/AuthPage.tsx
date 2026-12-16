import React, { useState } from 'react';
import { FIGURE_BOX } from '@fitsync/shared-types';
import type { ApiError } from '../lib/api';
import type { Athlete } from '../lib/media';
import Figure, { lessMotion } from '../library/Figure';
import AuthPreview from './AuthPreview';
import type { Tone } from './Page';

interface AuthPageProps {
  title: string;
  /** The giant word, and who stands in front of it */
  wall: { word: string; athlete: Athlete; tone: Tone };
  note?: React.ReactNode;
  button: string;
  onSubmit: () => Promise<unknown>;
  onProblem?: (problem: ApiError) => boolean;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

const MOVES: [move: string, equipment: string, name: string][] = [['squat', 'barbell', 'Squat'], ['bench-press', 'barbell', 'Bench press'], ['deadlift', 'barbell', 'Deadlift'], ['pull-up', 'pull-up-bar', 'Pull-up']];

/** The shape of every page you see before signing in: one gym, the form on glass in it, one place for problems. */
const AuthPage: React.FC<AuthPageProps> = ({ title, wall, note, button, onSubmit, onProblem, children, footer }) => {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setProblem('');
    try {
      await onSubmit();
    } catch (error) {
      if (!onProblem?.(error as ApiError)) setProblem((error as ApiError).message);
    } finally {
      setBusy(false);
    }
  };
  // Everything leans a little towards the mouse. The closer it stands, the more it moves.
  const lean = (e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType !== 'mouse' || lessMotion()) return;
    const box = e.currentTarget;
    box.style.setProperty('--mx', String((e.clientX / box.clientWidth - 0.5) * 2));
    box.style.setProperty('--my', String((e.clientY / box.clientHeight - 0.5) * 2));
  };

  return (
    <main className="auth" onPointerMove={lean}>
      <div className="auth-room" aria-hidden><i /><i /><i /></div>
      <div className="auth-side">
        <p className="auth-logo"><span className="material-symbols-outlined" aria-hidden>fitness_center</span><span>Fit<b>Sync</b></span></p>
        <div className="auth-card">
          <h1>{title}</h1>
          {note && <p className="mt-2 text-on-surface-variant">{note}</p>}
          <form onSubmit={submit} className="mt-6 flex flex-col gap-4">
            {children}
            {problem && <p role="alert" className="text-error">{problem}</p>}
            <button type="submit" disabled={busy} className="btn-primary !min-h-12 text-base">{busy ? 'One moment…' : button}</button>
          </form>
          {footer && <div className="mt-5 text-on-surface-variant">{footer}</div>}
        </div>
        <ul className="auth-moves" aria-hidden>
          {MOVES.map(([move, equipment, name], i) => <li key={move} style={{ '--i': i, aspectRatio: FIGURE_BOX.width / (FIGURE_BOX.height + 30) } as React.CSSProperties}><Figure move={move} equipment={equipment} className="w-full" /><span>{name}</span></li>)}
        </ul>
      </div>
      <AuthPreview {...wall} />
    </main>
  );
};

export const AUTH_LINK = 'font-semibold text-primary hover:underline';
export default AuthPage;
