import React from 'react';
import { Link } from 'react-router-dom';

interface PhotoCardProps {
  to: string;
  photo: string;
  title: string;
  /** Above the title, for example the time */
  top?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
  draggable?: boolean;
}

/** A photo you can open, with its title on it. */
const PhotoCard: React.FC<PhotoCardProps> = ({ to, photo, title, top, children, className = 'h-64', draggable }) => (
  <Link to={to} draggable={draggable} className={`photo-card group ${className}`}>
    <img src={photo} alt="" loading="lazy" draggable={false} />
    {top && <span className="relative mb-auto flex flex-wrap items-center gap-1.5">{top}</span>}
    <span className="photo-title">{title}</span>
    {children && <span className="relative block truncate text-white/85">{children}</span>}
  </Link>
);

export default PhotoCard;
