import React from 'react';
import { Link } from 'react-router-dom';
import PlanCover, { type CoverExercise } from './PlanCover';

interface PhotoCardProps {
  to: string;
  photo: string | CoverExercise[];
  title: string;
  /** Above the title, for example the time */
  top?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
  draggable?: boolean;
}

/** A photo you can open, with its title on it. For a plan: its own exercises. */
const PhotoCard: React.FC<PhotoCardProps> = ({ to, photo, title, top, children, className = 'h-64', draggable }) => (
  <Link to={to} draggable={draggable} className={`photo-card group ${className}`}>
    {typeof photo === 'string' ? <img src={photo} alt="" loading="lazy" draggable={false} /> : <PlanCover large exercises={photo} className="!absolute inset-0" />}
    {top && <span className="relative mb-auto flex flex-wrap items-center gap-1.5">{top}</span>}
    <span className="photo-title">{title}</span>
    {children && <span className="relative block truncate text-white/85">{children}</span>}
  </Link>
);

export default PhotoCard;
