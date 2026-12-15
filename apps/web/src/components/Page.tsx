import React from 'react';

export const PageHeader: React.FC<{ title: string; note?: string; children?: React.ReactNode }> = ({ title, note, children }) => (
  <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
    <div>
      <h1>{title}</h1>
      {note && <p className="mt-1 text-on-surface-variant">{note}</p>}
    </div>
    {children && <div className="flex flex-wrap gap-2">{children}</div>}
  </div>
);

export const Empty: React.FC<{ icon: string; title: string; children?: React.ReactNode }> = ({ icon, title, children }) => (
  <div className="flex flex-col items-center px-6 py-10 text-center">
    <span className="material-symbols-outlined mb-3 text-outline !text-[32px]" aria-hidden>{icon}</span>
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

export const Loading: React.FC<{ rows?: number }> = ({ rows = 3 }) => (
  <div role="status" aria-label="Loading" className="flex flex-col gap-4">
    {Array.from({ length: rows }, (_, i) => <div key={i} className="h-28 animate-pulse rounded-lg bg-surface-container" />)}
  </div>
);
