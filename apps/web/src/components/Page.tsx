import React from 'react';
import { PARTNER, PHOTOS, type PhotoName } from '../lib/photos';
import CountUp from './CountUp';

export interface Score { value: number; label: string; digits?: number; unit?: string }

interface PageHeaderProps {
  title: string;
  note?: React.ReactNode;
  photo?: PhotoName;
  /** Before the title, for example a picture of the person */
  lead?: React.ReactNode;
  /** Lower, for pages where you need the space */
  compact?: boolean;
  /** The scoreboard under the title */
  stats?: Score[];
  children?: React.ReactNode;
}

const Poster: React.FC<{ name: PhotoName; second?: boolean }> = ({ name, second }) => (
  <span className={`poster ${second ? 'poster-second' : ''}`}><img src={PHOTOS[name].src} alt="" style={{ objectPosition: PHOTOS[name].focus }} /></span>
);

/** The top of every page: gym floor, two posters of people training, big wall lettering and a scoreboard. */
export const PageHeader: React.FC<PageHeaderProps> = ({ title, note, photo = 'deadlift', lead, compact, stats, children }) => (
  <header className={`floor page-header ${compact ? 'page-header-compact' : ''}`}>
    <span className="posters" aria-hidden><Poster name={photo} /><Poster name={PARTNER[photo]} second /></span>
    <span className="wall-ghost" aria-hidden>{title}</span>
    <div className="relative flex flex-1 flex-wrap items-end justify-between gap-x-6 gap-y-4 p-5 sm:p-7">
      <div className="flex min-w-0 items-center gap-4">
        {lead}
        <div className="min-w-0">
          <h1 className="wall">{title}</h1>
          {note && <p className="mt-1.5 max-w-xl text-[0.9375rem] text-on-surface/90">{note}</p>}
        </div>
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
    {stats && stats.length > 0 && (
      <dl className="scoreboard">
        {stats.map((s) => <div key={s.label}><dd><CountUp value={s.value} digits={s.digits} />{s.unit && <small> {s.unit}</small>}</dd><dt>{s.label}</dt></div>)}
      </dl>
    )}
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
    <div className="h-52 animate-pulse rounded-2xl bg-surface-container-high" />
    {Array.from({ length: rows }, (_, i) => <div key={i} className="h-28 animate-pulse rounded-lg bg-surface-container-high" />)}
  </div>
);
