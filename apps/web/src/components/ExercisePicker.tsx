import React, { useEffect, useState } from 'react';
import { api } from '../lib/api';
import type { Exercise, PagedExercises } from '../lib/types';
import { useApi } from '../lib/useApi';
import { Empty } from './Page';

const describe = (exercise: Exercise) =>
  [exercise.equipment?.name ?? 'No equipment', exercise.muscles.find((m) => m.targetType === 'PRIMARY')?.muscle.name].filter(Boolean).join(', ');

/** The whole library, searched on the server, 30 at a time. */
const ExercisePicker: React.FC<{ onPick: (exercise: Exercise) => void }> = ({ onPick }) => {
  const [filter, setFilter] = useState({ query: '', category: '', page: 1 });
  const [items, setItems] = useState<Exercise[]>([]);
  const [pages, setPages] = useState(1);
  const [problem, setProblem] = useState('');
  const muscles = useApi<{ category: string }[]>('/exercises/muscles');
  const categories = [...new Set((muscles.data ?? []).map((m) => m.category))].sort();

  useEffect(() => {
    let current = true;
    const timer = setTimeout(() => {
      const params = new URLSearchParams({ page: String(filter.page), limit: '30' });
      if (filter.query.trim()) params.set('search', filter.query.trim());
      if (filter.category) params.set('muscleCategory', filter.category);
      api<PagedExercises>('GET', `/exercises?${params}`)
        .then((found) => {
          if (!current) return;
          setItems((before) => (filter.page === 1 ? found.data : [...before, ...found.data]));
          setPages(found.totalPages);
          setProblem('');
        })
        .catch((e: Error) => current && setProblem(e.message));
    }, 200);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [filter]);

  return (
    <section className="card flex max-h-[75vh] flex-col !p-0 max-lg:max-h-96" aria-labelledby="library">
      <div className="flex flex-col gap-3 border-b border-outline-variant p-4">
        <h2 id="library">Exercises</h2>
        <input type="search" aria-label="Find an exercise" placeholder="Find an exercise" className="field" value={filter.query} onChange={(e) => setFilter({ ...filter, query: e.target.value, page: 1 })} />
        <select aria-label="Muscle group" className="field" value={filter.category} onChange={(e) => setFilter({ ...filter, category: e.target.value, page: 1 })}>
          <option value="">All muscle groups</option>
          {categories.map((c) => <option key={c}>{c}</option>)}
        </select>
      </div>
      <ul className="flex-1 overflow-y-auto py-1">
        {items.map((exercise) => (
          <li key={exercise.id}>
            <button type="button" onClick={() => onPick(exercise)} className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left hover:bg-surface-container-high">
              <span className="min-w-0">
                <span className="block truncate font-medium">{exercise.name}</span>
                <span className="block truncate text-xs text-on-surface-variant">{describe(exercise)}</span>
              </span>
              <span className="material-symbols-outlined text-primary" aria-hidden>add</span>
            </button>
          </li>
        ))}
        {problem && <li className="px-4 py-3 text-error">{problem}</li>}
        {!items.length && !problem && <li><Empty icon="search_off" title="Nothing found" /></li>}
        {filter.page < pages && <li className="p-3 text-center"><button type="button" className="btn-secondary" onClick={() => setFilter({ ...filter, page: filter.page + 1 })}>Show more</button></li>}
      </ul>
    </section>
  );
};

export default ExercisePicker;
