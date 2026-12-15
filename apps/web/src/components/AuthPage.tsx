import React, { useState } from 'react';
import type { ApiError } from '../lib/api';

const PLATES = ['h-[78%]', 'h-[62%]', 'h-[46%]', 'h-[30%]'];

interface AuthPageProps {
  title: string;
  note?: React.ReactNode;
  button: string;
  onSubmit: () => Promise<unknown>;
  onProblem?: (problem: ApiError) => boolean;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

/** The shape of every page you see before signing in: one form, one button, one place for problems. */
const AuthPage: React.FC<AuthPageProps> = ({ title, note, button, onSubmit, onProblem, children, footer }) => {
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
    <main className="grid min-h-dvh lg:grid-cols-[minmax(26rem,2fr)_3fr]">
      <div className="flex flex-col px-6 py-8 sm:px-12">
        <p className="flex items-center gap-3 text-xl font-extrabold tracking-tight"><span className="brand-mark" aria-hidden><i /><i /><i /></span>FitSync</p>
        <div className="m-auto w-full max-w-sm py-12">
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
      <div className="relative hidden items-center overflow-hidden bg-primary-container lg:flex" aria-hidden>
        <div className="absolute inset-x-0 h-6 bg-outline/40" />
        <div className="relative ml-[18%] flex h-full items-center gap-4">
          {PLATES.map((height, i) => <span key={height} className={`w-20 rounded-xl ${height} ${i === 3 ? 'bg-tertiary' : 'bg-primary'}`} style={{ opacity: i === 3 ? 1 : 1 - i * 0.22 }} />)}
        </div>
      </div>
    </main>
  );
};

export const AUTH_LINK = 'font-semibold text-primary hover:underline';
export default AuthPage;
