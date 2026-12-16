import React, { useEffect, useState } from 'react';
import Dialog from '../components/Dialog';
import NotificationModal from '../components/NotificationModal';
import { Empty, Loading, PageHeader, Problem } from '../components/Page';
import { api } from '../lib/api';
import { count } from '../lib/format';
import type { Exercise, PagedExercises } from '../lib/types';
import { useApi } from '../lib/useApi';

const ExerciseForm: React.FC<{ exercise?: Exercise; equipment: { id: string; name: string }[]; onClose: () => void; onSaved: () => void }> = ({ exercise, equipment, onClose, onSaved }) => {
  const [form, setForm] = useState({
    name: exercise?.name ?? '', description: exercise?.description ?? '', steps: (exercise?.steps ?? []).join('\n'), equipmentId: exercise?.equipmentId ?? '',
  });
  const [problem, setProblem] = useState('');
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = { ...form, equipmentId: form.equipmentId || null, steps: form.steps.split('\n').map((s) => s.trim()).filter(Boolean) };
    try {
      await (exercise ? api('PATCH', `/exercises/${exercise.id}`, body) : api('POST', '/exercises', body));
      onSaved();
    } catch (error) {
      setProblem((error as Error).message);
    }
  };
  return (
    <Dialog title={exercise ? 'Edit exercise' : 'New exercise'} onClose={onClose} width="max-w-lg">
      <form onSubmit={save} className="flex flex-col gap-4">
        <label className="label">Name<input className="field" maxLength={120} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required autoFocus /></label>
        <label className="label">
          Equipment
          <select className="field" value={form.equipmentId} onChange={(e) => setForm({ ...form, equipmentId: e.target.value })}>
            <option value="">No equipment</option>
            {equipment.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </label>
        <label className="label">Description<textarea className="field" rows={2} maxLength={2000} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label>
        <label className="label">Steps, one on each line<textarea className="field" rows={5} value={form.steps} onChange={(e) => setForm({ ...form, steps: e.target.value })} /></label>
        {problem && <p role="alert" className="text-error">{problem}</p>}
        <button type="submit" className="btn-primary mt-2">Save</button>
      </form>
    </Dialog>
  );
};

const ExerciseManagement: React.FC = () => {
  const equipment = useApi<{ id: string; name: string }[]>('/exercises/equipment');
  const [text, setText] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const { data, error, reload } = useApi<PagedExercises>(`/exercises?${new URLSearchParams({ page: String(page), limit: '25', search })}`);
  const [editing, setEditing] = useState<Exercise | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Exercise | null>(null);
  const [problem, setProblem] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(text.trim());
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [text]);

  const remove = async (exercise: Exercise) => {
    setDeleting(null);
    setProblem('');
    try {
      await api('DELETE', `/exercises/${exercise.id}`);
      reload();
    } catch (e) {
      setProblem((e as Error).message);
    }
  };

  if (error) return <Problem message={error} onRetry={reload} />;
  if (!data) return <Loading />;
  return (
    <>
      <PageHeader athlete="press" tone="mint" title="Exercises" note={`${count(data.total, 'exercise')}${search ? ` for “${search}”` : ' coaches can choose from'}`}>
        <button type="button" className="btn-primary" onClick={() => setEditing('new')}><span className="material-symbols-outlined" aria-hidden>add</span>New exercise</button>
      </PageHeader>
      {problem && <div className="mb-4"><Problem message={problem} /></div>}
      <section className="card !p-0">
        <div className="border-b border-outline-variant p-4"><input type="search" aria-label="Find an exercise" placeholder="Find an exercise" className="field max-w-xs" value={text} onChange={(e) => setText(e.target.value)} /></div>
        <ul className="divide-y divide-outline-variant">
          {data.data.map((exercise) => (
            <li key={exercise.id} className="flex items-center gap-2 px-4 py-2.5">
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{exercise.name}</span>
                <span className="block truncate text-on-surface-variant">{[exercise.equipment?.name ?? 'No equipment', ...exercise.muscles.map((m) => m.muscle.name)].join(', ')}</span>
              </span>
              <button type="button" className="icon-button" aria-label={`Edit ${exercise.name}`} onClick={() => setEditing(exercise)}><span className="material-symbols-outlined" aria-hidden>edit</span></button>
              <button type="button" className="icon-button" aria-label={`Delete ${exercise.name}`} onClick={() => setDeleting(exercise)}><span className="material-symbols-outlined" aria-hidden>delete</span></button>
            </li>
          ))}
          {!data.data.length && <li><Empty icon="search_off" title="Nothing found" /></li>}
        </ul>
        {data.totalPages > 1 && (
          <div className="flex items-center justify-between gap-3 border-t border-outline-variant p-3">
            <button type="button" className="btn-secondary" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button>
            <span className="text-on-surface-variant">Page {data.page} of {data.totalPages}</span>
            <button type="button" className="btn-secondary" disabled={page >= data.totalPages} onClick={() => setPage(page + 1)}>Next</button>
          </div>
        )}
      </section>
      {editing && <ExerciseForm exercise={editing === 'new' ? undefined : editing} equipment={equipment.data ?? []} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
      <NotificationModal isOpen={!!deleting} type="danger" title={`Delete ${deleting?.name}?`} message="An exercise that is already part of a workout cannot be deleted." confirmLabel="Delete exercise" onConfirm={() => deleting && remove(deleting)} onCancel={() => setDeleting(null)} />
    </>
  );
};

export default ExerciseManagement;
