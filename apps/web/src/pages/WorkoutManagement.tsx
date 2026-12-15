import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import NotificationModal from '../components/NotificationModal';
import { Empty, Loading, PageHeader, Problem } from '../components/Page';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { count, shortDate, time } from '../lib/format';
import type { Plan } from '../lib/types';
import { useApi } from '../lib/useApi';

type Status = 'planned' | 'missed' | 'started' | 'done';
const LABEL: Record<Status, string> = { planned: 'Planned', missed: 'Not done', started: 'Started', done: 'Done' };
const STYLE: Record<Status, string> = { planned: '', missed: 'pill-wait', started: 'pill-wait', done: 'pill-good' };
const PAGE = 25;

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
      <PageHeader photo="deadlift" title="Workouts" stats={(['planned', 'done', 'missed'] as const).map((s) => ({ value: data.filter((p) => statusOf(p) === s).length, label: LABEL[s].toLowerCase() }))}>
        {!athlete && <Link to="/workout-builder" className="btn-primary"><span className="material-symbols-outlined" aria-hidden>add</span>New workout</Link>}
      </PageHeader>
      {problem && <div className="mb-4"><Problem message={problem} /></div>}
      {data.length ? (
        <section className="card !p-0">
          <div className="flex flex-wrap gap-3 border-b border-outline-variant p-4">
            <input type="search" aria-label="Filter by workout or client" placeholder="Filter by workout or client" className="field max-w-xs" value={query} onChange={(e) => setQuery(e.target.value)} />
            <select aria-label="Status" className="field max-w-40" value={status} onChange={(e) => setStatus(e.target.value as Status | '')}>
              <option value="">Any status</option>
              {Object.entries(LABEL).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </div>
          <ul className="divide-y divide-outline-variant">
            {shown.slice(0, limit).map((plan) => {
              const s = statusOf(plan);
              return (
                <li key={plan.id} className="flex items-center gap-2 pr-2 hover:bg-surface-container-high">
                  <Link to={`/workout-builder?planId=${plan.id}`} className="grid min-w-0 flex-1 items-center gap-x-4 gap-y-1 px-4 py-3 sm:grid-cols-[2fr_1.4fr_1.2fr_6rem]">
                    <span><span className="font-semibold">{plan.title}</span><span className="block text-on-surface-variant">{count(plan.exercises.length, 'exercise')}</span></span>
                    <span className="truncate">{plan.client?.fullName}</span>
                    <span className="text-on-surface-variant">{plan.scheduledDate ? `${shortDate(plan.scheduledDate)}, ${time(plan.scheduledDate)}` : 'No date'}</span>
                    <span><span className={`pill ${STYLE[s]}`}>{LABEL[s]}</span></span>
                  </Link>
                  {!athlete && <button type="button" className="icon-button" aria-label={`Delete ${plan.title}`} onClick={() => setDeleting(plan)}><span className="material-symbols-outlined" aria-hidden>delete</span></button>}
                </li>
              );
            })}
            {!shown.length && <li><Empty icon="search_off" title="No workout matches" /></li>}
          </ul>
          {shown.length > limit && <div className="border-t border-outline-variant p-3 text-center"><button type="button" className="btn-secondary" onClick={() => setLimit(limit + PAGE)}>Show more</button></div>}
        </section>
      ) : (
        <div className="card"><Empty icon="assignment" title="No workouts yet">{!athlete && <Link to="/workout-builder" className="font-semibold text-primary hover:underline">Make the first one</Link>}</Empty></div>
      )}
      <NotificationModal isOpen={!!deleting} type="danger" title={`Delete “${deleting?.title}”?`} message={deleting?.session ? 'Your client already trained this. Their results are deleted too.' : 'It disappears from your client’s calendar.'} confirmLabel="Delete workout" onConfirm={() => deleting && remove(deleting)} onCancel={() => setDeleting(null)} />
    </>
  );
};

export default WorkoutManagement;
