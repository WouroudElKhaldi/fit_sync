import { searchLibrary, type Library, type LibraryFilter, type LibraryItem } from '@fitsync/shared-types';
import React, { useMemo, useState } from 'react';
import { equipmentOf, namesOf, Picture } from '../library/ExerciseCard';
import ExerciseDetails from '../library/ExerciseDetails';
import Filters from '../library/Filters';
import Dialog from './Dialog';
import { Empty } from './Page';

const PAGE = 30;

/** Find an exercise, look at it, choose the equipment, add it. The plus adds it straight away. */
const ExercisePicker: React.FC<{ library: Library; onPick: (exercise: LibraryItem) => void }> = ({ library, onPick }) => {
  const [filter, setFilter] = useState<LibraryFilter>({});
  const [limit, setLimit] = useState(PAGE);
  const [open, setOpen] = useState<LibraryItem | null>(null);
  const found = useMemo(() => searchLibrary(library, filter), [library, filter]);
  const add = (item: LibraryItem) => {
    setOpen(null);
    onPick(item);
  };
  return (
    <section className="card flex max-h-[78vh] flex-col !p-0 max-lg:max-h-[30rem]" aria-labelledby="library">
      <div className="flex flex-col gap-3 border-b border-outline-variant p-4">
        <h2 id="library">Exercises <span className="text-sm font-normal text-on-surface-variant">{found.length}</span></h2>
        <Filters stacked library={library} value={filter} onChange={(next) => { setFilter(next); setLimit(PAGE); }} />
      </div>
      <ul className="flex-1 overflow-y-auto py-1">
        {found.slice(0, limit).map((item) => (
          <li key={item.id} className="flex items-center gap-1 pr-2 hover:bg-surface-container-high">
            <button type="button" onClick={() => setOpen(item)} className="flex min-w-0 flex-1 items-center gap-3 py-2 pl-3 text-left">
              <Picture library={library} item={item} className="size-14 shrink-0 rounded-md" />
              <span className="min-w-0">
                <span className="line-clamp-2 font-medium leading-tight">{item.name}</span>
                <span className="block truncate text-xs text-on-surface-variant">{[equipmentOf(library, item)?.name, namesOf(library, item.primary)[0]].filter(Boolean).join(', ')}</span>
              </span>
            </button>
            <button type="button" className="icon-button text-primary" aria-label={`Add ${item.name}`} onClick={() => add(item)}><span className="material-symbols-outlined" aria-hidden>add</span></button>
          </li>
        ))}
        {!found.length && <li><Empty icon="search_off" title="Nothing found" /></li>}
        {found.length > limit && <li className="p-3 text-center"><button type="button" className="btn-secondary" onClick={() => setLimit(limit + PAGE)}>Show more</button></li>}
      </ul>
      {open && (
        <Dialog title={open.name} width="max-w-5xl" onClose={() => setOpen(null)}>
          <ExerciseDetails library={library} item={open} onSwitch={setOpen} action={<button type="button" className="btn-primary self-start" onClick={() => add(open)}><span className="material-symbols-outlined" aria-hidden>add</span>Add to the workout</button>} />
        </Dialog>
      )}
    </section>
  );
};

export default ExercisePicker;
