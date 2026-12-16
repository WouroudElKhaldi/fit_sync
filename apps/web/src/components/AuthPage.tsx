import React, { useState } from 'react';
import type { ApiError } from '../lib/api';
import type { Athlete } from '../lib/media';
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

/** The shape of every page you see before signing in: one form, one button, one place for problems. */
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

  return (
    <main className="grid min-h-dvh max-lg:grid-rows-[auto_1fr] lg:grid-cols-[minmax(26rem,5fr)_6fr]">
      <div className="order-2 flex flex-col px-6 py-8 sm:px-12 lg:order-none">
        <p className="flex items-center gap-3 text-xl font-extrabold tracking-tight"><span className="brand-mark" aria-hidden><i /><i /><i /></span>FitSync</p>
        <div className="m-auto w-full max-w-sm py-8 lg:py-12">
          <h1>{title}</h1>
          {note && <p className="mt-2 text-on-surface-variant">{note}</p>}
          <form onSubmit={submit} className="mt-8 flex flex-col gap-5">
            {children}
            {problem && <p role="alert" className="text-error">{problem}</p>}
            <button type="submit" disabled={busy} className="btn-primary !min-h-11">{busy ? 'One moment…' : button}</button>
          </form>
          {footer && <div className="mt-6 text-on-surface-variant">{footer}</div>}
        </div>
      </div>
      <AuthPreview {...wall} />
    </main>
  );
};

export const AUTH_LINK = 'font-semibold text-primary hover:underline';
export default AuthPage;
