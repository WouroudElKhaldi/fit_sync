import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { focusOf } from '@fitsync/shared-types';
import Analysis from '../analysis/Analysis';
import NotificationModal from '../components/NotificationModal';
import { Empty, Loading, PageHeader, Problem } from '../components/Page';
import PhotoCard from '../components/PhotoCard';
import ProgressLine from '../components/ProgressLine';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { count, fullDate, kg, shortDate, time } from '../lib/format';
import { PHOTOS } from '../lib/media';
import { useApi } from '../lib/useApi';

interface Progress {
  client: { id: string; fullName: string; email: string; bio: string | null; becameTraineeAt: string };
  biometricsTimeline: { loggedAt: string; weight: number; height: number | null; bodyFat: number | null; leanMass: number | null }[];
  trainingSessions: { planId: string; title: string; completedAt: string; totalVolume: number; clientNotes: string | null }[];
  futureWorkouts: { planId: string; title: string; scheduledDate: string | null; exerciseCount: number; moves: (string | null)[] }[];
}
interface RecordItem { id: string; weight: number; reps: number | null; achievedAt: string; exercise: { name: string } }

const when = (date: string | null) => (date ? `${shortDate(date)}, ${time(date)}` : 'No date');

const Section: React.FC<{ title: string; look?: string; children: React.ReactNode }> = ({ title, look = 'card', children }) => (
  <section className={look}>
    <h2 className="mb-4">{title}</h2>
    {children}
  </section>
);

const ClientDetails: React.FC = () => {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const progress = useApi<Progress>(`/trainers/clients/${id}/progress`);
  const records = useApi<RecordItem[]>(`/biometrics/${id}/prs`);
  const [ending, setEnding] = useState(false);
  const [tab, setTab] = useState<'overview' | 'analysis'>('overview');
  const [problem, setProblem] = useState('');

  if (progress.error) return <Problem message={progress.error} onRetry={progress.reload} />;
  if (!progress.data) return <Loading />;
  const { client, biometricsTimeline: body, trainingSessions, futureWorkouts } = progress.data;
  const latest = body[body.length - 1];
  const history = [...trainingSessions].reverse();
  const measurements = latest && [
    { label: 'Weight', value: latest.weight, unit: 'kg' },
    { label: 'Body fat', value: latest.bodyFat, unit: '%' },
    { label: 'Lean mass', value: latest.leanMass, unit: 'kg' },
    { label: 'Height', value: latest.height, unit: 'cm' },
  ];

  const endCoaching = async () => {
    setEnding(false);
    try {
      await api('DELETE', `/users/${client.id}/trainer`);
      navigate('/clients');
    } catch (error) {
      setProblem((error as Error).message);
    }
  };

  return (
    <div className="flex flex-col gap-6 [&>header]:!mb-0">
      <PageHeader athlete="band" tone="mint" title={client.fullName} note={`${client.email} · with you since ${fullDate(client.becameTraineeAt)}`} stats={[{ value: trainingSessions.length, label: 'workouts done' }, { value: Math.round(trainingSessions.reduce((n, s) => n + s.totalVolume, 0) / 100) / 10, digits: 1, unit: 't', label: 'lifted' }, { value: futureWorkouts.length, label: 'coming up' }]}>
        {user?.role === 'TRAINER' && <button type="button" className="btn-secondary" onClick={() => setEnding(true)}>End coaching</button>}
        <Link to={`/workout-builder?clientId=${client.id}`} className="btn-primary"><span className="material-symbols-outlined" aria-hidden>add</span>Plan a workout</Link>
      </PageHeader>
      {problem && <Problem message={problem} />}
      <div role="tablist" aria-label="Client" className="flex gap-2">{(['overview', 'analysis'] as const).map((name) => <button key={name} type="button" role="tab" aria-selected={tab === name} className="choice capitalize" onClick={() => setTab(name)}>{name}</button>)}</div>
      {tab === 'analysis' && <Analysis userId={client.id} />}
      {client.bio && <p className="max-w-prose">{client.bio}</p>}

      <div className={`grid items-start gap-6 xl:grid-cols-[3fr_2fr] ${tab === 'overview' ? '' : 'hidden'}`}>
        <div className="flex min-w-0 flex-col gap-6">
          <Section title="Body weight">
            {body.length > 1 ? (
              <ProgressLine unit="kg" points={body.map((b) => ({ date: b.loggedAt, value: b.weight }))} />
            ) : (
              <Empty icon="monitor_weight" title="Not enough measurements yet">The line appears after two.</Empty>
            )}
            {measurements && (
              <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-outline-variant pt-4 sm:grid-cols-4">
                {measurements.map(({ label, value, unit }) => (
                  <div key={label}>
                    <dt className="text-on-surface-variant">{label}</dt>
                    <dd className="text-lg font-semibold tabular-nums">{value === null ? '–' : `${value} ${unit}`}</dd>
                  </div>
                ))}
              </dl>
            )}
          </Section>
          <Section title="Finished workouts">
            {history.length ? (
              <ul className="divide-y divide-outline-variant">
                {history.slice(0, 10).map((s) => (
                  <li key={s.planId} className="flex flex-wrap justify-between gap-x-4 py-3 first:pt-0 last:pb-0">
                    <span className="min-w-0"><span className="font-semibold">{s.title}</span>{s.clientNotes && <span className="block text-on-surface-variant">“{s.clientNotes}”</span>}</span>
                    <span className="text-on-surface-variant sm:text-right">{shortDate(s.completedAt)}<span className="block tabular-nums">{kg(s.totalVolume)}</span></span>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty icon="fitness_center" title="No finished workouts yet" />
            )}
          </Section>
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          <Section title="Coming up">
            {futureWorkouts.length ? (
              <ul className="flex flex-col gap-1.5">
                {futureWorkouts.map((w, i) => (
                  <li key={w.planId}>
                    {i === 0 ? (
                      <PhotoCard to={`/workout-builder?planId=${w.planId}`} photo={PHOTOS[focusOf(w.moves)]} title={w.title} className="h-52" top={<span className="pill">{when(w.scheduledDate)}</span>}>{count(w.exerciseCount, 'exercise')}</PhotoCard>
                    ) : (
                      <Link to={`/workout-builder?planId=${w.planId}`} className="-mx-1.5 flex items-center gap-3 rounded-lg p-1.5 hover:bg-surface-container-high">
                        <img src={PHOTOS[focusOf(w.moves)]} alt="" className="thumb" />
                        <span className="min-w-0"><span className="block truncate font-semibold">{w.title}</span><span className="block text-on-surface-variant">{when(w.scheduledDate)}</span></span>
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <Empty icon="event" title="Nothing planned" />
            )}
          </Section>
          <Section title="Personal records" look="block-card tone tone-lilac">
            {records.data?.length ? (
              <ul className="divide-y divide-outline-variant">
                {records.data.map((r) => (
                  <li key={r.id} className="flex items-baseline justify-between gap-4 py-3 first:pt-0 last:pb-0">
                    <span>{r.exercise.name}<span className="block text-xs text-on-surface-variant">{fullDate(r.achievedAt)}</span></span>
                    <span className="shrink-0 text-lg font-bold tabular-nums text-tertiary">{r.weight} kg{r.reps && <span className="text-sm font-medium"> × {r.reps}</span>}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty icon="trophy" title="No records yet" />
            )}
          </Section>
        </div>
      </div>
      <NotificationModal isOpen={ending} type="danger" title={`Stop coaching ${client.fullName}?`} message="You will no longer see their workouts and measurements. They can send you a new request later." confirmLabel="End coaching" onConfirm={endCoaching} onCancel={() => setEnding(false)} />
    </div>
  );
};

export default ClientDetails;
