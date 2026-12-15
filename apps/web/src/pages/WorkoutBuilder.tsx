import { startWeight, type Library, type LibraryItem } from '@fitsync/shared-types';
import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import ExerciseEditor, { type ExerciseRow } from '../components/ExerciseEditor';
import ExercisePicker from '../components/ExercisePicker';
import { Empty, Loading, PageHeader, Problem } from '../components/Page';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { toLocalInput } from '../lib/format';
import type { Person, Plan } from '../lib/types';
import { useApi } from '../lib/useApi';
import { useLibrary } from '../library/useLibrary';

const tomorrow = () => {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  date.setHours(17, 0, 0, 0);
  return date;
};

const newRow = (exercise: LibraryItem, library: Library): ExerciseRow => {
  const weight = String(startWeight(library.equipment.find((e) => e.id === exercise.equipmentId)?.weights ?? []));
  const timed = exercise.measure === 'TIME';
  return {
    key: crypto.randomUUID(), exerciseId: exercise.id, name: exercise.name, timed, equipmentId: null, rest: timed ? '30' : '90', notes: '',
    sets: Array.from({ length: 3 }, () => ({ reps: '10', weight, seconds: '30' })),
  };
};

const rowsOf = (plan: Plan): ExerciseRow[] =>
  plan.exercises.map((e) => ({
    key: crypto.randomUUID(), exerciseId: e.exerciseId, name: e.exercise.name, timed: e.sets.some((s) => s.expectedSeconds), equipmentId: e.equipmentId, rest: String(e.restTimeSec ?? 60), notes: e.notes ?? '',
    sets: e.sets.map((s) => ({ reps: String(s.expectedReps), weight: String(s.expectedWeight), seconds: String(s.expectedSeconds ?? 30) })),
  }));

const WorkoutBuilder: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const planId = params.get('planId');
  const coach = user?.role === 'TRAINER';
  const readOnly = user?.role === 'USER';
  const { library, error: libraryError } = useLibrary();
  const plan = useApi<Plan>(planId ? `/workouts/plans/${planId}` : null);
  const people = useApi<Person[]>(readOnly ? null : coach ? '/trainers/clients' : '/users?role=USER');

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [clientId, setClientId] = useState(params.get('clientId') ?? '');
  const [date, setDate] = useState(() => toLocalInput(params.get('date') ? new Date(params.get('date')!) : tomorrow()));
  const [rows, setRows] = useState<ExerciseRow[]>([]);
  const [problem, setProblem] = useState('');
  const [saving, setSaving] = useState(false);

  const source = plan.data;
  const clients = people.data ?? [];
  // Someone else's plan (sent to you in a chat) is a starting point: saving makes your own copy.
  const mine = !!source && !readOnly && (user?.role === 'ADMIN' || source.createdById === user?.id || clients.some((c) => c.id === source.clientId));
  const started = mine && !!source.session;
  const locked = started || readOnly;

  useEffect(() => {
    if (!source) return;
    setTitle(source.title);
    setDescription(source.description ?? '');
    if (source.scheduledDate) setDate(toLocalInput(new Date(source.scheduledDate)));
    setRows(rowsOf(source));
  }, [source]);
  useEffect(() => {
    if (mine) setClientId(source.clientId);
  }, [mine, source]);

  const move = (index: number, by: -1 | 1) =>
    setRows((all) => {
      const next = [...all];
      [next[index], next[index + by]] = [next[index + by], next[index]];
      return next;
    });

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const asCopy = ((e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null)?.value === 'copy';
    if (!rows.length) {
      setProblem('Add at least one exercise.');
      return;
    }
    setSaving(true);
    setProblem('');
    const details = { title, description: description || undefined, scheduledDate: new Date(date).toISOString(), clientId };
    const exercises = rows.map((row, orderIndex) => ({
      exerciseId: row.exerciseId,
      equipmentId: row.equipmentId,
      orderIndex,
      restTimeSec: Number(row.rest) || 0,
      notes: row.notes || undefined,
      sets: row.sets.map((s, setIndex) => ({ setIndex, expectedReps: row.timed ? 1 : Number(s.reps), expectedWeight: Number(s.weight), expectedSeconds: row.timed ? Number(s.seconds) : null })),
    }));
    try {
      if (mine && !asCopy) await api('PATCH', `/workouts/plans/${planId}`, started ? details : { ...details, exercises });
      else await api('POST', '/workouts/plans', { ...details, exercises });
      navigate('/workouts');
    } catch (error) {
      setProblem((error as Error).message);
      setSaving(false);
    }
  };

  const error = plan.error ?? people.error ?? libraryError;
  if (error) return <Problem message={error} />;
  if (!library || (planId && !source) || (!readOnly && !people.data)) return <Loading />;

  let note: string | undefined;
  if (started) note = 'Your client already started this one, so its exercises are fixed. You can save it as a new workout.';
  else if (source && !mine && !readOnly) note = 'Starting from a plan someone shared with you';

  return (
    <form onSubmit={save}>
      <PageHeader compact photo="deadlift" title={mine ? 'Edit workout' : readOnly ? title : 'New workout'} note={note}>
        {mine && <button type="submit" value="copy" disabled={saving} className="btn-secondary">Save as new</button>}
        {!readOnly && <button type="submit" value="save" disabled={saving} className="btn-primary">{saving ? 'Saving…' : mine ? 'Save changes' : 'Save workout'}</button>}
      </PageHeader>
      {problem && <div className="mb-4"><Problem message={problem} /></div>}

      <div className={`grid items-start gap-6 ${locked ? '' : 'lg:grid-cols-[minmax(0,1fr)_23rem]'}`}>
        <div className="flex min-w-0 flex-col gap-4">
          <fieldset disabled={readOnly} className="card grid gap-4 sm:grid-cols-2">
            <label className="label sm:col-span-2">Name<input className="field" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} placeholder="Lower body" required /></label>
            {!readOnly && (
              <label className="label">
                Client
                <select className="field" value={clientId} onChange={(e) => setClientId(e.target.value)} required>
                  <option value="" disabled>Choose a client</option>
                  {clients.map((c) => <option key={c.id} value={c.id}>{c.fullName}</option>)}
                  {coach && <option value={user.id}>Myself (keep as a template)</option>}
                </select>
              </label>
            )}
            <label className="label">Day and time<input className="field" type="datetime-local" value={date} onChange={(e) => setDate(e.target.value)} required /></label>
            <label className="label sm:col-span-2">Goal of this workout (optional)<textarea className="field" rows={2} maxLength={2000} value={description} onChange={(e) => setDescription(e.target.value)} /></label>
          </fieldset>
          {rows.length ? (
            <ol className="flex flex-col gap-4">
              {rows.map((row, i) => (
                <ExerciseEditor
                  key={row.key}
                  library={library}
                  row={row}
                  first={i === 0}
                  last={i === rows.length - 1}
                  locked={locked}
                  onMove={(by) => move(i, by)}
                  onRemove={() => setRows(rows.filter((r) => r.key !== row.key))}
                  onChange={(next) => setRows(rows.map((r) => (r.key === row.key ? next : r)))}
                />
              ))}
            </ol>
          ) : (
            <div className="card"><Empty icon="exercise" title="No exercises yet">Choose one from the list to start.</Empty></div>
          )}
        </div>
        {!locked && (
          <div className="lg:sticky lg:top-22">
            <ExercisePicker library={library} onPick={(exercise) => setRows((all) => [...all, newRow(exercise, library)])} />
          </div>
        )}
      </div>
    </form>
  );
};

export default WorkoutBuilder;
