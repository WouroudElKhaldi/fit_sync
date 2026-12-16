import React from 'react';
import { ATHLETES, type Athlete } from '../lib/media';
import CountUp from './CountUp';

export interface Score { value: number; label: string; digits?: number; unit?: string }
/** A block of colour. Everything inside uses dark letters, in both themes. */
export type Tone = 'lilac' | 'peach' | 'mint' | 'chalk';

interface PageHeaderProps {
  title: string;
  note?: React.ReactNode;
  athlete?: Athlete;
  tone?: Tone;
  /** Lower, for pages where you need the space */
  compact?: boolean;
  stats?: Score[];
  children?: React.ReactNode;
}

/** Width of the lettering for a height of 1, so that every word is as wide as the header. */
const wide = (text: string) => [...text.toUpperCase()].reduce((sum, c) => sum + (c === 'W' ? 0.69 : c === 'M' ? 0.62 : /[I'.]/.test(c) ? 0.25 : c === ' ' ? 0.2 : 0.475), 0);

/** One giant word on a wall of colour. */
export const Wall: React.FC<{ as?: 'h1' | 'span'; children: string }> = ({ as: Tag = 'h1', children }) => (
  <Tag className="stage-word" style={{ '--w': wide(children) } as React.CSSProperties}>{children}</Tag>
);

/** The top of every page: an athlete in front of a word as wide as the page. */
export const PageHeader: React.FC<PageHeaderProps> = ({ title, note, athlete = 'barbell', tone = 'lilac', compact, stats, children }) => (
  <header className={`stage tone tone-${tone} ${compact ? 'stage-compact' : ''}`}>
    <Wall>{title}</Wall>
    <img className="stage-athlete" src={ATHLETES[athlete]} alt="" />
    {note && <p className="stage-note">{note}</p>}
    <div className="relative mt-auto flex flex-wrap items-center gap-2">
      {stats && stats.length > 0 && (
        <dl className="flex flex-wrap gap-2">
          {stats.map((s) => <div key={s.label} className="score"><dd><CountUp value={s.value} digits={s.digits} />{s.unit && <small> {s.unit}</small>}</dd><dt>{s.label}</dt></div>)}
        </dl>
      )}
      {children}
    </div>
  </header>
);

export const Empty: React.FC<{ icon: string; title: string; children?: React.ReactNode }> = ({ icon, title, children }) => (
  <div className="flex flex-col items-center px-6 py-10 text-center">
    <span className="mb-3 flex size-14 items-center justify-center rounded-full bg-surface-container-high text-primary" aria-hidden><span className="material-symbols-outlined !text-[28px]">{icon}</span></span>
    <p className="font-semibold">{title}</p>
    {children && <div className="mt-1 max-w-sm text-on-surface-variant">{children}</div>}
  </div>
);

export const Problem: React.FC<{ message: string; onRetry?: () => void }> = ({ message, onRetry }) => (
  <div role="alert" className="card flex flex-wrap items-center justify-between gap-4 !border-error/40">
    <p>{message}</p>
    {onRetry && <button type="button" onClick={onRetry} className="btn-secondary">Try again</button>}
  </div>
);

export const Loading: React.FC<{ rows?: number }> = ({ rows = 2 }) => (
  <div role="status" aria-label="Loading" className="flex flex-col gap-4">
    <div className="h-80 animate-pulse rounded-2xl bg-surface-container-high" />
    {Array.from({ length: rows }, (_, i) => <div key={i} className="h-28 animate-pulse rounded-lg bg-surface-container-high" />)}
  </div>
);
