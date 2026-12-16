import React from 'react';
import { Link } from 'react-router-dom';
import CountUp from './CountUp';
import type { Tone } from './Page';

/** A block of colour with one big number. */
const StatCard: React.FC<{ label: string; value: number; note: string; icon: string; tone: Tone; route?: string }> = ({ label, value, note, icon, tone, route }) => {
  const body = (
    <>
      <span className="flex items-center justify-between gap-2 text-base font-bold">{label}<span className="material-symbols-outlined block-icon" aria-hidden>{icon}</span></span>
      <span><span className="figure block"><CountUp value={value} /></span><span className="mt-2 block text-on-surface-variant">{note}</span></span>
    </>
  );
  const look = `block-card tone tone-${tone} min-h-44 justify-between`;
  return route ? <Link to={route} className={`${look} transition-transform duration-200 hover:-translate-y-1`}>{body}</Link> : <div className={look}>{body}</div>;
};

export default StatCard;
