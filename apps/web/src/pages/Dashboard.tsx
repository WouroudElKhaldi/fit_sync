import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Empty, Loading, PageHeader, Problem } from '../components/Page';
import StatCard from '../components/StatCard';
import Avatar from '../components/Avatar';
import PhotoCard from '../components/PhotoCard';
import PlanCover, { exercisesOf } from '../components/PlanCover';
import BarbellChart, { type Week } from '../components/BarbellChart';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { count, time } from '../lib/format';
import { PHOTOS } from '../lib/media';
import type { Plan } from '../lib/types';
import { useApi } from '../lib/useApi';

interface Stats {
  totalClients: number;
  workoutsThisWeek: number;
  completedSessionsThisWeek: number;
  pendingFeedbackCount: number;
  recentActivity: { sessionId: string; planTitle: string; clientName: string; clientId: string; completedAt: string; totalVolume: number }[];
}
interface Analytics { volumeTimeline: { date: string; volume: number }[] }
interface Session {
  id: string;
  completedAt: string | null;
  clientNotes: string | null;
  trainerFeedback: string | null;
  trainerRating: number | null;
  workoutPlan: { title: string; client: { fullName: string } };
}
interface Invitation { id: string; group: { name: string; createdBy: { fullName: string } } }
interface Connection { id: string; requester: { fullName: string; role: string } }

const DAY = 86_400_000;
const WEEKS = 5;
const date = (value: string | number) => new Date(value).toLocaleDateString([], { day: 'numeric', month: 'short' });

const perWeek = (timeline: Analytics['volumeTimeline']): Week[] =>
  Array.from({ length: WEEKS }, (_, i) => {
    const end = Date.now() - (WEEKS - 1 - i) * 7 * DAY;
    const inWeek = timeline.filter((t) => {
      const at = new Date(t.date).getTime();
      return at > end - 7 * DAY && at <= end;
    });
    return { label: i === WEEKS - 1 ? 'This week' : `to ${date(end)}`, volume: inWeek.reduce((sum, t) => sum + t.volume, 0) };
  });

const Requests: React.FC<{ userId: string }> = ({ userId }) => {
  const connections = useApi<Connection[]>(`/messages/connections/pending/${userId}`);
  const invitations = useApi<Invitation[]>(`/messages/invitations/${userId}`);
  const [problem, setProblem] = useState('');

  const respond = async (path: string, status: 'ACCEPTED' | 'REJECTED') => {
    setProblem('');
    try {
      await api('PATCH', path, { status });
      connections.reload();
      invitations.reload();
    } catch (error) {
      setProblem((error as Error).message);
    }
  };
  const items = [
    ...(connections.data ?? []).map((c) => ({
      id: c.id, path: `/messages/connections/${c.id}/respond`, who: c.requester.fullName,
      what: c.requester.role === 'USER' ? 'wants you as their coach' : 'wants to connect',
    })),
    ...(invitations.data ?? []).map((i) => ({
      id: i.id, path: `/messages/invitations/${i.id}/respond`, who: i.group.createdBy.fullName, what: `invited you to “${i.group.name}”`,
    })),
  ];
  if (!items.length) return null;

  return (
    <section className="block-card tone tone-chalk" aria-labelledby="requests">
      <h2 id="requests" className="mb-3">Requests</h2>
      <ul className="divide-y divide-outline-variant">
        {items.map((item) => (
          <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
            <p><span className="font-semibold">{item.who}</span> {item.what}</p>
            <span className="flex gap-2">
              <button type="button" className="btn-secondary" onClick={() => respond(item.path, 'REJECTED')}>Decline</button>
              <button type="button" className="btn-primary" onClick={() => respond(item.path, 'ACCEPTED')}>Accept</button>
            </span>
          </li>
        ))}
      </ul>
      {problem && <p role="alert" className="mt-3 text-error">{problem}</p>}
    </section>
  );
};

const dayName = (value: Date) => {
  const days = Math.round((new Date(value).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / DAY);
  if (days === 0) return 'Today';
  return days === 1 ? 'Tomorrow' : value.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'short' });
};

/** Who trains next, and what. */
const NextUp: React.FC<{ plans: Plan[] }> = ({ plans }) => {
  const start = new Date().setHours(0, 0, 0, 0);
  const [first, ...rest] = plans
    .filter((p) => p.scheduledDate && !p.session?.completedAt && new Date(p.scheduledDate).getTime() >= start)
    .sort((a, b) => (a.scheduledDate! < b.scheduledDate! ? -1 : 1))
    .slice(0, 5);
  return (
    <section className="min-w-0 xl:col-span-2" aria-labelledby="next">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 id="next">Next on the floor</h2>
        <Link to="/planner" className="font-semibold text-primary hover:underline">Planner</Link>
      </div>
      {first ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <PhotoCard to={`/workout-builder?planId=${first.id}`} photo={exercisesOf(first)} title={first.title} className="h-80" top={<span className="pill">{dayName(new Date(first.scheduledDate!))}, {time(first.scheduledDate!)}</span>}>
            {first.client && `${first.client.fullName}, `}{count(first.exercises.length, 'exercise')}
          </PhotoCard>
          <ul className="flex flex-col gap-2">
            {rest.map((plan) => (
              <li key={plan.id}>
                <Link to={`/workout-builder?planId=${plan.id}`} className="flex items-center gap-3 rounded-lg border border-outline-variant bg-surface-container-low p-2.5 hover:bg-surface-container-high">
                  <PlanCover exercises={exercisesOf(plan)} className="thumb" />
                  <span className="min-w-0"><span className="block truncate font-semibold">{plan.client?.fullName ?? plan.title}</span><span className="block truncate text-on-surface-variant">{dayName(new Date(plan.scheduledDate!))}, {time(plan.scheduledDate!)}</span></span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <div className="card"><Empty icon="event" title="Nobody is planned yet"><Link to="/workout-builder" className="font-semibold text-primary hover:underline">Plan a workout</Link></Empty></div>
      )}
    </section>
  );
};

const CoachOverview: React.FC<{ userId: string }> = ({ userId }) => {
  const stats = useApi<Stats>(`/trainers/${userId}/dashboard-stats`);
  const analytics = useApi<Analytics>(`/trainers/${userId}/analytics`);
  const sessions = useApi<Session[]>(`/workouts/sessions/trainer/${userId}`);

  const plans = useApi<Plan[]>(`/workouts/plans/trainer/${userId}`);

  const weeks = useMemo(() => perWeek(analytics.data?.volumeTimeline ?? []), [analytics.data]);
  const waiting = (sessions.data ?? [])
    .filter((s) => s.completedAt && (s.trainerRating === null || !s.trainerFeedback))
    .sort((a, b) => (a.completedAt! < b.completedAt! ? -1 : 1));

  const error = stats.error ?? analytics.error ?? sessions.error ?? plans.error;
  if (error) return <Problem message={error} onRetry={() => [stats, analytics, sessions, plans].forEach((s) => s.reload())} />;
  if (!stats.data || !analytics.data || !sessions.data || !plans.data) return <Loading />;

  return (
    <div className="flex flex-col gap-5">
      <Requests userId={userId} />
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-4">
        <section className="block-card tone tone-peach xl:col-span-2" aria-labelledby="review">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 id="review">Waiting for your feedback</h2>
              <p className="figure mt-3 !text-7xl">{waiting.length}</p>
            </div>
            {waiting.length > 3 && <Link to="/session-review" className="btn-primary">See all</Link>}
          </div>
          {waiting.length ? (
            <ul className="mt-4 flex flex-col gap-2">
              {waiting.slice(0, 3).map((s) => (
                <li key={s.id}>
                  <Link to={`/session-review?session=${s.id}`} className="flex items-center gap-3 rounded-lg bg-surface-container-high p-2.5 hover:bg-surface-container-highest">
                    <Avatar name={s.workoutPlan.client.fullName} />
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">{s.workoutPlan.client.fullName}</span>
                      <span className="block truncate text-on-surface-variant">{s.workoutPlan.title}{s.clientNotes && `: “${s.clientNotes}”`}</span>
                    </span>
                    <span className="shrink-0 pr-1.5 text-on-surface-variant">{date(s.completedAt!)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-auto pt-6 text-base font-medium">All caught up. Sessions show up here when a client finishes one.</p>
          )}
        </section>
        <div className="grid grid-cols-2 gap-5 xl:col-span-2">
          <StatCard label="Clients" value={stats.data.totalClients} note="train with you" icon="group" tone="mint" route="/clients" />
          <StatCard label="Sessions" value={stats.data.completedSessionsThisWeek} note="done in 7 days" icon="check" tone="chalk" />
          <PhotoCard to="/workout-builder" photo={PHOTOS.coach} title="Plan a workout" className="photo-card-low col-span-2 h-44">
            {count(stats.data.workoutsThisWeek, 'workout')} made in 7 days
          </PhotoCard>
        </div>
        <NextUp plans={plans.data} />
        <section className="card min-w-0 xl:col-span-2" aria-labelledby="volume">
          <h2 id="volume">Weight lifted by your clients</h2>
          <p className="mb-5 mt-1 text-on-surface-variant">Every finished set, weight times repetitions</p>
          <BarbellChart weeks={weeks} />
        </section>
      </div>
    </div>
  );
};

const Dashboard: React.FC = () => {
  const { user } = useAuth();
  if (!user) return null;
  return (
    <>
      <PageHeader athlete="barbell" title={new Date().toLocaleDateString([], { weekday: 'long' })} note={`Hi, ${user.fullName.split(' ')[0]}`} />
      {user.role === 'USER' ? (
        <div className="card">
          <Empty icon="smartphone" title="Your training is in the mobile app">
            This website is for coaches. Here you can still read your messages and change your settings.
          </Empty>
        </div>
      ) : (
        <CoachOverview userId={user.id} />
      )}
    </>
  );
};

export default Dashboard;
