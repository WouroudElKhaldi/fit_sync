import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Avatar from '../components/Avatar';
import { Empty, Loading, PageHeader, Problem } from '../components/Page';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { clock, count, kg, shortDate } from '../lib/format';
import type { LoggedSet, Session } from '../lib/types';
import { useApi } from '../lib/useApi';

const needsReview = (s: Session) => s.trainerRating === null || !s.trainerFeedback;

const byExercise = (sets: LoggedSet[]) => {
  const groups = new Map<string, { id: string; name: string; order: number; sets: LoggedSet[] }>();
  for (const set of sets) {
    const { id, orderIndex, exercise } = set.workoutExercise;
    const group = groups.get(id) ?? { id, name: exercise.name, order: orderIndex, sets: [] };
    group.sets.push(set);
    groups.set(id, group);
  }
  return [...groups.values()].sort((a, b) => a.order - b.order);
};

const SetResult: React.FC<{ set: LoggedSet }> = ({ set }) => {
  const done = set.status === 'COMPLETED' || set.status === 'MODIFIED';
  const reps = set.actualReps ?? set.expectedReps;
  const weight = set.actualWeight ?? set.expectedWeight;
  const less = done && (reps < set.expectedReps || weight < set.expectedWeight);
  const color = less ? 'text-tertiary' : done ? '' : 'text-on-surface-variant';
  return (
    <tr className="border-t border-outline-variant">
      <td className="py-2 pr-4">{set.expectedSeconds ? clock(set.expectedSeconds) : `${set.expectedReps} × ${set.expectedWeight} kg`}</td>
      <td className={`py-2 pr-4 font-semibold ${color}`}>{done ? (set.expectedSeconds ? clock(set.durationSec ?? set.expectedSeconds) : `${reps} × ${weight} kg`) : 'Not done'}</td>
      <td className="py-2 tabular-nums text-on-surface-variant">{done && set.durationSec ? clock(set.durationSec) : ''}</td>
    </tr>
  );
};

const Review: React.FC<{ session: Session; onSaved: (next: Partial<Session>) => void }> = ({ session, onSaved }) => {
  const [rating, setRating] = useState(session.trainerRating ?? 0);
  const [feedback, setFeedback] = useState(session.trainerFeedback ?? '');
  const [state, setState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [problem, setProblem] = useState('');
  const minutes = Math.round((new Date(session.completedAt!).getTime() - new Date(session.startedAt).getTime()) / 60_000);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rating) {
      setProblem('Choose a rating first.');
      return;
    }
    setProblem('');
    setState('saving');
    try {
      const next = { trainerRating: rating, trainerFeedback: feedback.trim() };
      await api('PATCH', `/workouts/sessions/${session.id}/feedback`, next);
      setState('saved');
      onSaved(next);
    } catch (error) {
      setState('idle');
      setProblem((error as Error).message);
    }
  };

  return (
    <div className="card min-w-0">
      <h2>{session.workoutPlan.title}</h2>
      <p className="mt-1 text-on-surface-variant">{session.workoutPlan.client.fullName} · {shortDate(session.completedAt!)} · {minutes} min · {kg(session.totalVolume)} lifted</p>
      {session.clientNotes && <blockquote className="mt-4 rounded-md bg-surface-container-high px-4 py-3">“{session.clientNotes}”</blockquote>}

      <div className="mt-6 grid gap-6 sm:grid-cols-2 2xl:grid-cols-3">
        {byExercise(session.loggedSets).map((group) => (
          <table key={group.id} className="w-full self-start text-left">
            <caption className="pb-2 text-left font-semibold">{group.name}</caption>
            <thead className="text-xs text-on-surface-variant"><tr><th className="pb-1 font-medium">Planned</th><th className="pb-1 font-medium">Done</th><th className="pb-1 font-medium">Time</th></tr></thead>
            <tbody>{group.sets.map((set) => <SetResult key={set.id} set={set} />)}</tbody>
          </table>
        ))}
      </div>

      <form onSubmit={save} className="mt-6 flex flex-col gap-4 border-t border-outline-variant pt-5">
        <fieldset>
          <legend className="mb-1.5 font-medium">How did it go?</legend>
          <div className="flex gap-1">
            {[1, 2, 3, 4, 5].map((star) => (
              <label key={star} className="icon-button has-focus-visible:outline-2 has-focus-visible:outline-primary">
                <input type="radio" name="rating" value={star} checked={rating === star} onChange={() => setRating(star)} className="sr-only" />
                <span className="sr-only">{count(star, 'star')}</span>
                <span className={`material-symbols-outlined !text-[26px] ${star <= rating ? 'text-tertiary' : ''}`} style={{ fontVariationSettings: `"FILL" ${star <= rating ? 1 : 0}` }} aria-hidden>star</span>
              </label>
            ))}
          </div>
        </fieldset>
        <label className="label">
          Your feedback
          <textarea className="field min-h-24" value={feedback} maxLength={5000} onChange={(e) => { setFeedback(e.target.value); setState('idle'); }} placeholder="What went well, and what to change next time" required />
        </label>
        {problem && <p role="alert" className="text-error">{problem}</p>}
        <div className="flex items-center gap-3">
          <button type="submit" disabled={state === 'saving'} className="btn-primary">{state === 'saving' ? 'Sending…' : 'Send feedback'}</button>
          {state === 'saved' && <span role="status" className="text-good">Sent</span>}
        </div>
      </form>
    </div>
  );
};

const SessionReview: React.FC = () => {
  const { user } = useAuth();
  const [params] = useSearchParams();
  const [chosen, setChosen] = useState(params.get('session'));
  const { data, error, reload, setData } = useApi<Session[]>(`/workouts/sessions/trainer/${user?.id}`);
  const [show, setShow] = useState<'waiting' | 'all'>('waiting');

  const finished = useMemo(() => (data ?? []).filter((s) => s.completedAt), [data]);
  const waiting = finished.filter(needsReview);
  // The one you just answered stays in the list until you open another.
  const list = show === 'waiting' ? finished.filter((s) => needsReview(s) || s.id === chosen) : finished;
  const open = finished.find((s) => s.id === chosen) ?? list[0];

  const saved = (id: string, next: Partial<Session>) => {
    setChosen(id);
    setData((all) => all?.map((s) => (s.id === id ? { ...s, ...next } : s)) ?? null);
  };

  if (error) return <Problem message={error} onRetry={reload} />;
  if (!data) return <Loading />;
  return (
    <>
      <PageHeader athlete="hammer" tone="peach" title="Review" note={waiting.length ? `${count(waiting.length, 'session')} waiting for your feedback` : 'Every session has feedback'}>
        <select aria-label="Show" className="field !w-auto" value={show} onChange={(e) => setShow(e.target.value as typeof show)}>
          <option value="waiting">Waiting for feedback</option>
          <option value="all">All sessions</option>
        </select>
      </PageHeader>
      {open ? (
        <div className="grid items-start gap-6 lg:grid-cols-[20rem_1fr]">
          <ul className="card max-h-[70vh] divide-y divide-outline-variant overflow-y-auto !p-0 max-lg:max-h-64">
            {list.map((s) => (
              <li key={s.id}>
                <button type="button" aria-current={s.id === open.id} onClick={() => setChosen(s.id)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-surface-container-high aria-[current=true]:bg-primary-container aria-[current=true]:shadow-[inset_4px_0_0_var(--color-primary)]">
                  <Avatar name={s.workoutPlan.client.fullName} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{s.workoutPlan.client.fullName}</span>
                    <span className="block truncate text-on-surface-variant">{s.workoutPlan.title}, {shortDate(s.completedAt!)}</span>
                  </span>
                  {!needsReview(s) && <span className="material-symbols-outlined text-good" role="img" aria-label="Reviewed">check_circle</span>}
                </button>
              </li>
            ))}
          </ul>
          <Review key={open.id} session={open} onSaved={(next) => saved(open.id, next)} />
        </div>
      ) : (
        <div className="card"><Empty icon="task_alt" title="Nothing waiting">When a client finishes a workout, you can review it here.</Empty></div>
      )}
    </>
  );
};

export default SessionReview;
