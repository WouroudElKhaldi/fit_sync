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
  const body = (
    <>
      <span className="flex items-center justify-between text-sm font-medium text-on-surface-variant">
        {label}
        <span className={`material-symbols-outlined ${waiting ? 'text-tertiary' : ''}`} aria-hidden>{icon}</span>
      </span>
      <span className={`figure mt-4 block ${waiting ? 'text-tertiary' : ''}`}>{value}</span>
      {note && <span className="mt-2 block text-sm text-on-surface-variant">{note}</span>}
    </>
  );
  return route
    ? <Link to={route} className="card block transition-colors hover:border-outline">{body}</Link>
    : <div className="card">{body}</div>;
};

export default StatCard;
