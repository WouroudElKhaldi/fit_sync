import { searchLibrary, type LibraryFilter } from '@fitsync/shared-types';
import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Dialog from '../components/Dialog';
import { Empty, Loading, PageHeader, Problem } from '../components/Page';
import { mediaUrl } from '../lib/api';
import BodyMap, { sideOf } from '../library/BodyMap';
import ExerciseCard from '../library/ExerciseCard';
import ExerciseDetails from '../library/ExerciseDetails';
import Filters from '../library/Filters';
import { useLibrary } from '../library/useLibrary';

const PAGE = 24;
type Tab = 'exercises' | 'muscles' | 'equipment';

const LibraryPage: React.FC = () => {
  const { library, error, reload } = useLibrary();
  const [params, setParams] = useSearchParams();
  const tab = (params.get('tab') as Tab | null) ?? 'exercises';
  const [filter, setFilter] = useState<LibraryFilter>({});
  const [limit, setLimit] = useState(PAGE);
  const found = useMemo(() => (library ? searchLibrary(library, filter) : []), [library, filter]);

  if (error) return <Problem message={error} onRetry={reload} />;
  if (!library) return <Loading />;
  const open = library.exercises.find((e) => e.id === params.get('exercise'));
  const show = (next: LibraryFilter) => {
    setFilter(next);
    setLimit(PAGE);
  };
  const go = (next: Record<string, string>) => setParams(next, { replace: 'exercise' in next });
  const using = (key: 'muscle' | 'equipment', id: string) => library.exercises.filter((e) => (key === 'muscle' ? e.primary.includes(id) : e.equipmentId === id)).length;

  return (
    <>
      <PageHeader athlete="kettlebell" tone="mint" title="Library" stats={[{ value: library.exercises.length, label: 'exercises' }, { value: library.equipment.length, label: 'kinds of gear' }, { value: library.muscles.length, label: 'muscles' }]} />
      <div role="tablist" aria-label="Library" className="mb-5 flex flex-wrap gap-2">
        {(['exercises', 'muscles', 'equipment'] as const).map((name) => <button key={name} type="button" role="tab" aria-selected={tab === name} className="choice capitalize" onClick={() => go({ tab: name })}>{name}</button>)}
      </div>

      {tab === 'exercises' && (
        <>
          <Filters library={library} value={filter} onChange={show} />
          <p role="status" className="my-4 text-on-surface-variant">{found.length} found</p>
          {found.length ? <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">{found.slice(0, limit).map((item) => <li key={item.id}><ExerciseCard library={library} item={item} onOpen={() => go({ exercise: item.id })} /></li>)}</ul> : <div className="card"><Empty icon="search_off" title="No exercise fits all of this">Take one filter away.</Empty></div>}
          {found.length > limit && <div className="mt-5 text-center"><button type="button" className="btn-secondary" onClick={() => setLimit(limit + PAGE)}>Show more</button></div>}
        </>
      )}
      {tab === 'muscles' && (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {library.muscles.map((m) => (
            <li key={m.id} className="card flex gap-4">
              <BodyMap levels={Object.fromEntries(m.map.map((part) => [part, 1]))} label={`Where the ${m.name.toLowerCase()} is`} side={sideOf(m.map)} className="h-60 shrink-0" />
              <div className="flex min-w-0 flex-col">
                <h2>{m.name}</h2>
                <p className="text-sm text-on-surface-variant">{m.latin}</p>
                <p className="mt-2 font-medium">{m.does}</p>
                <p className="mt-1 text-on-surface-variant">{m.about}</p>
                <button type="button" className="mt-auto pt-3 text-left font-semibold text-primary hover:underline" onClick={() => { show({ muscleId: m.id }); go({ tab: 'exercises' }); }}>{using('muscle', m.id)} exercises</button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {tab === 'equipment' && (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {library.equipment.map((e) => (
            <li key={e.id} className="card flex flex-col overflow-hidden">
              {e.image && <img src={mediaUrl(e.image.url)} alt="" loading="lazy" className="-mx-5 -mt-5 mb-4 h-48 w-[calc(100%+2.5rem)] max-w-none object-cover" />}
              <h2>{e.name}</h2>
              <p className="text-sm text-on-surface-variant">{e.kind}</p>
              <p className="mt-2">{e.about}</p>
              {e.weights.length > 1 && <p className="mt-2 text-on-surface-variant"><span className="font-semibold text-on-surface">Usual weights:</span> {e.weights.length > 16 ? `${e.weights[0]} to ${e.weights[e.weights.length - 1]} kg, in steps of ${Math.round((e.weights[e.weights.length - 1] - e.weights[e.weights.length - 2]) * 100) / 100} kg` : `${e.weights.join(', ')} kg`}</p>}
              {e.image && <p className="mt-2 text-xs text-on-surface-variant">Photo: {e.image.author}, <a className="underline" href={e.image.source} target="_blank" rel="noreferrer">source</a>, {e.image.license}</p>}
              <button type="button" className="mt-auto pt-3 text-left font-semibold text-primary hover:underline" onClick={() => { show({ equipmentId: e.id }); go({ tab: 'exercises' }); }}>{using('equipment', e.id)} exercises</button>
            </li>
          ))}
        </ul>
      )}
      {open && <Dialog title={open.name} width="max-w-5xl" onClose={() => go({ tab })}><ExerciseDetails library={library} item={open} onSwitch={(next) => go({ exercise: next.id })} /></Dialog>}
    </>
  );
};

export default LibraryPage;
