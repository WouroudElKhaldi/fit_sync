import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Loading, PageHeader, Problem } from '../components/Page';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { time } from '../lib/format';
import type { Person, Plan } from '../lib/types';
import { useApi } from '../lib/useApi';

const addDays = (date: Date, days: number) => {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
};
const monday = (date: Date) => {
  const day = new Date(date);
  day.setHours(0, 0, 0, 0);
  return addDays(day, -((day.getDay() + 6) % 7));
};
const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();
const dayAndMonth = (date: Date) => date.toLocaleDateString([], { day: 'numeric', month: 'long' });

const WorkoutPlanner: React.FC = () => {
  const { user } = useAuth();
  const coach = user?.role !== 'USER';
  const { data, error, reload, setData } = useApi<Plan[]>(coach ? `/workouts/plans/trainer/${user?.id}` : `/workouts/plans/client/${user?.id}`);
  const [start, setStart] = useState(() => monday(new Date()));
  const [clientId, setClientId] = useState('');
  const [dragged, setDragged] = useState<string | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const [problem, setProblem] = useState('');

  const clients = useMemo(() => {
    const people = new Map<string, Person>();
    for (const { client } of data ?? []) if (client) people.set(client.id, client);
    return [...people.values()].sort((a, b) => a.fullName.localeCompare(b.fullName));
  }, [data]);
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));

  const moveTo = async (planId: string | null, day: Date) => {
    setOver(null);
    setDragged(null);
    const plan = data?.find((p) => p.id === planId);
    if (!plan?.scheduledDate || plan.session || sameDay(new Date(plan.scheduledDate), day)) return;
    const before = plan.scheduledDate;
    const at = new Date(before);
    const next = new Date(day);
    next.setHours(at.getHours(), at.getMinutes(), 0, 0);
    const show = (scheduledDate: string) => setData((all) => all?.map((p) => (p.id === plan.id ? { ...p, scheduledDate } : p)) ?? null);
    show(next.toISOString());
    setProblem('');
    try {
      await api('PATCH', `/workouts/plans/${plan.id}`, { scheduledDate: next.toISOString() });
    } catch (e) {
      show(before);
      setProblem((e as Error).message);
    }
  };

  if (error) return <Problem message={error} onRetry={reload} />;
  if (!data) return <Loading />;
  return (
    <>
      <PageHeader compact photo="rack" title="Planner" note={`${dayAndMonth(start)} to ${dayAndMonth(days[6])} ${days[6].getFullYear()}`}>
        {coach && (
          <select aria-label="Client" className="field !w-auto" value={clientId} onChange={(e) => setClientId(e.target.value)}>
            <option value="">All clients</option>
            {clients.map((c) => <option key={c.id} value={c.id}>{c.fullName}</option>)}
          </select>
        )}
        <button type="button" className="btn-secondary" onClick={() => setStart(monday(new Date()))}>This week</button>
        <button type="button" className="icon-button border border-outline-variant !bg-surface-container" aria-label="Week before" onClick={() => setStart(addDays(start, -7))}><span className="material-symbols-outlined" aria-hidden>chevron_left</span></button>
        <button type="button" className="icon-button border border-outline-variant !bg-surface-container" aria-label="Week after" onClick={() => setStart(addDays(start, 7))}><span className="material-symbols-outlined" aria-hidden>chevron_right</span></button>
      </PageHeader>
      {problem && <div className="mb-4"><Problem message={problem} /></div>}

      <ol className="grid gap-px overflow-hidden rounded-lg border border-outline-variant bg-outline-variant xl:grid-cols-7">
        {days.map((day, i) => {
          const today = sameDay(day, new Date());
          const plans = data
            .filter((p) => p.scheduledDate && sameDay(new Date(p.scheduledDate), day) && (!clientId || p.clientId === clientId))
            .sort((a, b) => (a.scheduledDate! < b.scheduledDate! ? -1 : 1));
          const at = new Date(day);
          at.setHours(17);
          const query = new URLSearchParams({ date: at.toISOString(), ...(clientId && { clientId }) });
          return (
            <li
              key={day.toISOString()}
              onDragOver={(e) => {
                if (!dragged) return;
                e.preventDefault();
                setOver(i);
              }}
              onDrop={() => void moveTo(dragged, day)}
              className={`flex min-w-0 flex-col p-3 xl:min-h-[28rem] ${over === i ? 'bg-primary-container' : 'bg-surface-container-low'}`}
            >
              <h2 className="mb-3 flex items-center gap-2 !text-sm">
                <span className={`flex size-8 items-center justify-center rounded-full text-base ${today ? 'bg-primary text-on-primary' : ''}`}>{day.getDate()}</span>
                <span className="font-medium text-on-surface-variant">{today ? 'Today' : day.toLocaleDateString([], { weekday: 'long' })}</span>
              </h2>
              <ul className="flex flex-col gap-2">
                {plans.map((plan) => {
                  const movable = coach && !plan.session;
                  return (
                    <li key={plan.id} draggable={movable} onDragStart={() => setDragged(plan.id)} onDragEnd={() => { setDragged(null); setOver(null); }} className={movable ? 'cursor-grab' : ''}>
                      <Link to={`/workout-builder?planId=${plan.id}`} draggable={false} className={`block rounded-md border-l-3 bg-surface-container-high px-3 py-2 hover:bg-surface-container-highest ${plan.session?.completedAt ? 'border-good' : 'border-primary'}`}>
                        <span className="block truncate font-semibold">{plan.title}</span>
                        {coach && <span className="block truncate">{plan.client?.fullName}</span>}
                        <span className="block text-xs text-on-surface-variant">{time(plan.scheduledDate!)}{plan.session?.completedAt && ', done'}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
              {coach && (
                <Link to={`/workout-builder?${query}`} aria-label={`Plan a workout on ${dayAndMonth(day)}`} className="mt-2 flex min-h-10 items-center justify-center rounded-md text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface xl:mt-auto">
                  <span className="material-symbols-outlined" aria-hidden>add</span>
                </Link>
              )}
            </li>
          );
        })}
      </ol>
      {coach && <p className="mt-3 text-on-surface-variant max-xl:hidden">Drag a workout to another day to move it. Finished ones stay where they are.</p>}
    </>
  );
};

export default WorkoutPlanner;
