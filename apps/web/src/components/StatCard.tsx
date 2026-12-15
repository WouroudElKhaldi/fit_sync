import React from 'react';
import { Link } from 'react-router-dom';

interface StatCardProps {
  label: string;
  value: string | number;
  note?: string;
  icon: string;
  /** Something here waits for you */
  waiting?: boolean;
  route?: string;
}

const StatCard: React.FC<StatCardProps> = ({ label, value, note, icon, waiting, route }) => {
  const look = `card flex min-h-32 flex-col justify-between overflow-hidden ${waiting ? '!border-transparent !bg-[#cdbfff] text-[#1f1a2b]' : ''}`;
  const quiet = waiting ? 'text-[#1f1a2b]/80' : 'text-on-surface-variant';
  const body = (
    <>
      <span className="flex items-center justify-between gap-2 font-semibold">
        {label}
        <span className={`material-symbols-outlined ${waiting ? '' : 'text-primary'}`} aria-hidden>{icon}</span>
      </span>
      <span className="mt-3 flex flex-wrap items-end gap-x-3">
        <span className="figure">{value}</span>
        {note && <span className={`pb-1 text-sm leading-tight ${quiet}`}>{note}</span>}
      </span>
    </>
  );
  return route
    ? <Link to={route} className={`${look} transition-transform duration-200 hover:-translate-y-0.5`}>{body}</Link>
    : <div className={look}>{body}</div>;
};

export default StatCard;
