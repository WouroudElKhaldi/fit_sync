import React from 'react';
import { PHOTOS, type PhotoName } from '../lib/photos';

interface PageHeaderProps {
  title: string;
  note?: React.ReactNode;
  photo?: PhotoName;
  /** Before the title, for example a picture of the person */
  lead?: React.ReactNode;
  /** Lower, for pages where you need the space */
  compact?: boolean;
  children?: React.ReactNode;
}

/** The top of every page: gym floor, big wall lettering, people training. */
export const PageHeader: React.FC<PageHeaderProps> = ({ title, note, photo = 'deadlift', lead, compact, children }) => (
  <header className={`floor relative mb-6 flex items-end overflow-hidden rounded-2xl p-5 sm:p-7 ${compact ? 'min-h-32' : 'min-h-44 sm:min-h-52'}`}>
    <img src={PHOTOS[photo].src} alt="" className="page-photo" style={{ objectPosition: PHOTOS[photo].focus }} />
    <div className="relative flex w-full flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="flex min-w-0 items-center gap-4">
        {lead}
        <div className="min-w-0">
          <h1 className="wall">{title}</h1>
          {note && <p className="mt-1.5 max-w-xl text-[0.9375rem] text-on-surface/85">{note}</p>}
        </div>
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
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
    <div className="h-52 animate-pulse rounded-2xl bg-surface-container-high" />
    {Array.from({ length: rows }, (_, i) => <div key={i} className="h-28 animate-pulse rounded-lg bg-surface-container-high" />)}
  </div>
);
