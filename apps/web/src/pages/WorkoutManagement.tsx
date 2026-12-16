import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import NotificationModal from '../components/NotificationModal';
import { Empty, Loading, PageHeader, Problem } from '../components/Page';
import PhotoCard from '../components/PhotoCard';
import { exercisesOf } from '../components/PlanCover';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { count, shortDate, time } from '../lib/format';
import type { Plan } from '../lib/types';
import { useApi } from '../lib/useApi';

type Status = 'planned' | 'missed' | 'started' | 'done';
const LABEL: Record<Status, string> = { planned: 'Planned', missed: 'Not done', started: 'Started', done: 'Done' };
const STYLE: Record<Status, string> = { planned: '', missed: 'pill-missed', started: 'pill-missed', done: 'pill-done' };
const PAGE = 24;

const statusOf = (plan: Plan): Status => {
  if (plan.session) return plan.session.completedAt ? 'done' : 'started';
  return plan.scheduledDate && new Date(plan.scheduledDate).getTime() < Date.now() - 86_400_000 ? 'missed' : 'planned';
};

const WorkoutManagement: React.FC = () => {
  const { user } = useAuth();
  const athlete = user?.role === 'USER';
  const { data, error, reload } = useApi<Plan[]>(athlete ? `/workouts/plans/client/${user.id}` : `/workouts/plans/trainer/${user?.id}`);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<Status | ''>('');
  const [limit, setLimit] = useState(PAGE);
  const [deleting, setDeleting] = useState<Plan | null>(null);
  const [problem, setProblem] = useState('');

  const remove = async (plan: Plan) => {
    setDeleting(null);
    setProblem('');
    try {
      await api('DELETE', `/workouts/plans/${plan.id}`);
      reload();
    } catch (e) {
      setProblem((e as Error).message);
    }
  };

  if (error) return <Problem message={error} onRetry={reload} />;
  if (!data) return <Loading />;
  const text = query.trim().toLowerCase();
  const shown = data.filter((p) => (!status || statusOf(p) === status) && `${p.title} ${p.client?.fullName ?? ''}`.toLowerCase().includes(text));

  return (
    <>
      <PageHeader athlete="hammer" tone="lilac" title="Workouts" stats={(['planned', 'done', 'missed'] as const).map((s) => ({ value: data.filter((p) => statusOf(p) === s).length, label: LABEL[s].toLowerCase() }))}>
        {!athlete && <Link to="/workout-builder" className="btn-primary"><span className="material-symbols-outlined" aria-hidden>add</span>New workout</Link>}
      </PageHeader>
      {problem && <div className="mb-4"><Problem message={problem} /></div>}
      {data.length ? (
        <section>
          <div className="mb-5 flex flex-wrap items-center gap-2">
            <input type="search" aria-label="Filter by workout or client" placeholder="Filter by workout or client" className="field sm:max-w-xs" value={query} onChange={(e) => setQuery(e.target.value)} />
            {(['', 'planned', 'started', 'done', 'missed'] as const).map((value) => <button key={value} type="button" className="choice" aria-pressed={status === value} onClick={() => { setStatus(value); setLimit(PAGE); }}>{value ? LABEL[value] : 'All'}</button>)}
          </div>
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {shown.slice(0, limit).map((plan) => {
              const s = statusOf(plan);
              return (
                <li key={plan.id} className="relative">
                  <PhotoCard to={`/workout-builder?planId=${plan.id}`} photo={exercisesOf(plan)} title={plan.title} top={<><span className={`pill ${STYLE[s]}`}>{LABEL[s]}</span><span className="pill">{plan.scheduledDate ? `${shortDate(plan.scheduledDate)}, ${time(plan.scheduledDate)}` : 'No date'}</span></>}>
                    {plan.client && `${plan.client.fullName}, `}{count(plan.exercises.length, 'exercise')}
                  </PhotoCard>
                  {!athlete && <button type="button" className="icon-button !absolute bottom-3 right-3 !bg-black/45 !text-white hover:!bg-black/70" aria-label={`Delete ${plan.title}`} onClick={() => setDeleting(plan)}><span className="material-symbols-outlined" aria-hidden>delete</span></button>}
                </li>
              );
            })}
          </ul>
          {!shown.length && <div className="card"><Empty icon="search_off" title="No workout matches" /></div>}
          {shown.length > limit && <div className="mt-5 text-center"><button type="button" className="btn-secondary" onClick={() => setLimit(limit + PAGE)}>Show more</button></div>}
        </section>
      ) : (
        <div className="card"><Empty icon="assignment" title="No workouts yet">{!athlete && <Link to="/workout-builder" className="font-semibold text-primary hover:underline">Make the first one</Link>}</Empty></div>
      )}
      <NotificationModal isOpen={!!deleting} type="danger" title={`Delete “${deleting?.title}”?`} message={deleting?.session ? 'Your client already trained this. Their results are deleted too.' : 'It disappears from your client’s calendar.'} confirmLabel="Delete workout" onConfirm={() => deleting && remove(deleting)} onCancel={() => setDeleting(null)} />
    </>
  );
};

export default WorkoutManagement;
