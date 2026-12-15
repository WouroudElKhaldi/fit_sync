import type { Library, LibraryItem } from '@fitsync/shared-types';
import React, { useState } from 'react';
import { mediaUrl } from '../lib/api';
import Figure from './Figure';

export const namesOf = (library: Library, ids: string[]) => ids.flatMap((id) => library.muscles.find((m) => m.id === id)?.name ?? []);
export const equipmentOf = (library: Library, item: LibraryItem) => library.equipment.find((e) => e.id === item.equipmentId);

/** A real photo when there is one, and the animated figure while you point at it. */
export const Picture: React.FC<{ library: Library; item: LibraryItem; moving?: boolean; className?: string }> = ({ library, item, moving, className = '' }) => (
  <span className={`picture ${className}`}>
    {item.image && !(moving && item.move) ? <img src={mediaUrl(item.image.small)} alt="" loading="lazy" className={`h-full w-full ${item.image.url.startsWith('/') ? 'object-cover' : 'bg-white object-contain p-1.5'}`} /> : item.move ? <Figure move={item.move} equipment={equipmentOf(library, item)?.slug} still={!moving} className="h-full" /> : <span className="material-symbols-outlined !text-[34px] text-outline">{item.category === 'Stretching' ? 'self_improvement' : 'exercise'}</span>}
  </span>
);

const ExerciseCard: React.FC<{ library: Library; item: LibraryItem; onOpen: () => void }> = ({ library, item, onOpen }) => {
  const [over, setOver] = useState(false);
  return (
    <button type="button" onClick={onOpen} onPointerEnter={() => setOver(true)} onPointerLeave={() => setOver(false)} onFocus={() => setOver(true)} onBlur={() => setOver(false)} className="exercise-card">
      <Picture library={library} item={item} moving={over} className="h-36 w-full" />
      <span className="flex w-full flex-1 flex-col p-3.5 text-left">
        <span className="font-semibold leading-snug">{item.name}</span>
        <span className="mt-1 text-on-surface-variant">{namesOf(library, item.primary).join(', ')}</span>
        <span className="mt-auto flex flex-wrap gap-1.5 pt-3">
          <span className="pill">{equipmentOf(library, item)?.name ?? 'No equipment'}</span>
          {item.video && <span className="pill"><span className="material-symbols-outlined !text-[15px]" aria-hidden>play_circle</span>Video</span>}
        </span>
      </span>
    </button>
  );
};

export default ExerciseCard;
