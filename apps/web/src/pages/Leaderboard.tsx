import { AGE_GROUPS, KINDS, type Board, type Kind } from '@fitsync/shared-types';
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import Avatar from '../components/Avatar';
import { Empty, Loading, PageHeader, Problem } from '../components/Page';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { count } from '../lib/format';
import { useApi } from '../lib/useApi';

const PERIODS = { week: 'This week', month: 'Month', year: 'Year' } as const;
const MEDALS = ['#ffd66b', '#d9d6e2', '#e6a874'];

/** Who did the most work. Points compare you with yourself, so nobody is ahead for being tall, heavy or young. */
const Leaderboard: React.FC = () => {
  const { user } = useAuth();
  const isCoach = user?.role !== 'USER';
  const SCOPES: [string, string][] = [...(isCoach ? [['clients', 'My clients'] as [string, string]] : []), ['following', 'People I follow'], ['everyone', 'Everyone']];
  const [scope, setScope] = useState(SCOPES[0][0]);
  const [period, setPeriod] = useState('week');
  const [kind, setKind] = useState<Kind | ''>('');
  const [gender, setGender] = useState('');
  const [age, setAge] = useState('');
  const [problem, setProblem] = useState('');
  const query = new URLSearchParams({ scope, period, ...(kind && { kind }), ...(scope !== 'following' && { ...(gender && { gender }), ...(age && { age }) }) });
  const { data, error, reload } = useApi<Board>(`/social/leaderboard?${query.toString()}`);
  const most = Math.max(1, ...(data?.rows.map((r) => r.points) ?? []));
  const join = async () => {
    try {
      await api('PATCH', `/users/${user!.id}`, { onLeaderboard: !data?.joined });
      reload();
    } catch (e) {
      setProblem((e as Error).message);
    }
  };
  return (
    <div className="flex flex-col gap-6 [&>header]:!mb-0">
      <PageHeader compact athlete="hammer" tone="peach" title="Ranking" note="Who did the most work" />
      <div className="flex flex-wrap items-center gap-2">
        {SCOPES.map(([value, label]) => <button key={value} type="button" aria-pressed={scope === value} className="choice" onClick={() => setScope(value)}>{label}</button>)}
        <span className="mx-1 h-6 w-px bg-outline-variant" aria-hidden />
        {Object.entries(PERIODS).map(([value, label]) => <button key={value} type="button" aria-pressed={period === value} className="choice" onClick={() => setPeriod(value)}>{label}</button>)}
        <select aria-label="Type" className="field !w-auto" value={kind} onChange={(e) => setKind(e.target.value as Kind | '')}><option value="">All training</option>{Object.entries(KINDS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
        {scope !== 'following' && (
          <>
            <select aria-label="Women or men" className="field !w-auto" value={gender} onChange={(e) => setGender(e.target.value)}><option value="">Women and men</option><option value="WOMAN">Women</option><option value="MAN">Men</option></select>
            <select aria-label="Age" className="field !w-auto" value={age} onChange={(e) => setAge(e.target.value)}><option value="">All ages</option>{AGE_GROUPS.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select>
          </>
        )}
      </div>
      {(problem || error) && <Problem message={problem || error!} onRetry={reload} />}
      {!data && !error && <Loading rows={1} />}
      {data && (
        <div className="grid items-start gap-6 xl:grid-cols-[2fr_1fr]">
          <section className="card">
            {data.rows.length ? (
              <ol className="flex flex-col gap-1">
                {data.rows.map((row, i) => {
                  const name = <><Avatar name={row.fullName} photo={row.avatar} /><span className="min-w-0"><span className="block truncate font-semibold">{row.me ? 'You' : row.fullName}</span><span className="block text-on-surface-variant">{count(row.workouts, 'workout')}, {row.minutes} min</span></span></>;
                  return (
                    <li key={row.id} className={`board-row ${row.me ? 'bg-surface-container-high' : ''}`} style={{ animationDelay: `${Math.min(i, 12) * 45}ms` }}>
                      <span className="board-place" style={row.place <= 3 ? { background: MEDALS[row.place - 1], color: '#1f1a2b' } : undefined}>{row.place}</span>
                      {scope === 'clients' ? <Link to={`/clients/${row.id}`} className="flex min-w-0 items-center gap-3 hover:underline">{name}</Link> : <span className="flex min-w-0 items-center gap-3">{name}</span>}
                      <span className="h-3 rounded-full bg-surface-container-highest max-sm:hidden" aria-hidden><span className="block h-full rounded-full bg-primary transition-[width] duration-700" style={{ width: `${(row.points / most) * 100}%` }} /></span>
                      <span className="text-right"><b className="figure !text-3xl">{row.points}</b><span className="block text-xs text-on-surface-variant">points</span></span>
                    </li>
                  );
                })}
              </ol>
            ) : <Empty icon="leaderboard" title="Nobody trained yet">The first finished workout starts the list.</Empty>}
          </section>
          <aside className="flex flex-col gap-6">
            <section className="block-card tone tone-lilac">
              <h2>How points work</h2>
              <ul className="mt-3 flex flex-col gap-2.5">
                <li>An hour of normal lifting is about 60 points.</li>
                <li>A weight counts by how heavy it is for you, compared to your own best.</li>
                <li>Moving your own body, like running or push-ups, counts a little more when you carry more. There is a limit.</li>
                <li>Age gives no points. It only decides your group.</li>
              </ul>
            </section>
            {scope === 'everyone' && <section className="card"><h2>{data.joined ? 'You are on this list' : 'You are not on this list'}</h2><p className="mb-4 mt-1 text-on-surface-variant">Other people see only your name, photo and points.</p><button type="button" className={data.joined ? 'btn-secondary' : 'btn-primary'} onClick={() => void join()}>{data.joined ? 'Leave the list' : 'Join the list'}</button></section>}
          </aside>
        </div>
      )}
    </div>
  );
};

export default Leaderboard;
