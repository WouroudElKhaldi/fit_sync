import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Avatar from '../components/Avatar';
import Dialog from '../components/Dialog';
import NotificationModal from '../components/NotificationModal';
import { Empty, Loading, PageHeader, Problem, type Tone } from '../components/Page';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { fullDate, kg } from '../lib/format';
import type { Person } from '../lib/types';
import { useApi } from '../lib/useApi';

interface Client extends Person {
  createdAt: string;
  biometrics: { weight: number }[];
  workoutPlans: { session: { completedAt: string | null; totalVolume: number } | null }[];
}
interface Request { id: string; createdAt: string; requester: Person & { role: string } }
interface Account extends Person { username: string; role: 'USER' | 'TRAINER' | 'ADMIN'; isVerified: boolean; createdAt: string }

const TONES: Tone[] = ['lilac', 'peach', 'mint', 'chalk'];
const ROLES = { USER: 'Athlete', TRAINER: 'Coach', ADMIN: 'Admin' };

const matches = (query: string, person: Person) =>
  `${person.fullName} ${person.email}`.toLowerCase().includes(query.trim().toLowerCase());

const SearchField: React.FC<{ value: string; onChange: (value: string) => void }> = ({ value, onChange }) => (
  <input type="search" aria-label="Filter by name or email" placeholder="Filter by name or email" value={value} onChange={(e) => onChange(e.target.value)} className="field max-w-xs" />
);

const lastSession = (client: Client) =>
  client.workoutPlans
    .flatMap((plan) => (plan.session?.completedAt ? [{ at: plan.session.completedAt, volume: plan.session.totalVolume }] : []))
    .sort((a, b) => (a.at < b.at ? 1 : -1))[0];

const CoachClients: React.FC<{ userId: string }> = ({ userId }) => {
  const clients = useApi<Client[]>('/trainers/clients');
  const requests = useApi<Request[]>(`/messages/connections/pending/${userId}`);
  const [query, setQuery] = useState('');
  const [problem, setProblem] = useState('');

  const respond = async (id: string, status: 'ACCEPTED' | 'REJECTED') => {
    setProblem('');
    try {
      await api('PATCH', `/messages/connections/${id}/respond`, { status });
      clients.reload();
      requests.reload();
    } catch (error) {
      setProblem((error as Error).message);
    }
  };

  if (clients.error) return <Problem message={clients.error} onRetry={clients.reload} />;
  if (!clients.data) return <Loading />;
  const asking = (requests.data ?? []).filter((r) => r.requester.role === 'USER');
  const shown = clients.data.filter((c) => matches(query, c));

  return (
    <div className="flex flex-col gap-6">
      {asking.length > 0 && (
        <section className="block-card tone tone-mint" aria-labelledby="asking">
          <h2 id="asking" className="mb-3">Want you as their coach</h2>
          <ul className="divide-y divide-outline-variant">
            {asking.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0">
                <Avatar name={r.requester.fullName} />
                <p className="min-w-0 flex-1">
                  <span className="block font-semibold">{r.requester.fullName}</span>
                  <span className="block text-on-surface-variant">Asked on {fullDate(r.createdAt)}</span>
                </p>
                <button type="button" className="btn-secondary" onClick={() => respond(r.id, 'REJECTED')}>Decline</button>
                <button type="button" className="btn-primary" onClick={() => respond(r.id, 'ACCEPTED')}>Accept</button>
              </li>
            ))}
          </ul>
          {problem && <p role="alert" className="mt-3 text-error">{problem}</p>}
        </section>
      )}
      {clients.data.length ? (
        <section>
          <div className="mb-5"><SearchField value={query} onChange={setQuery} /></div>
          <ul className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
            {shown.map((client, i) => {
              const last = lastSession(client);
              return (
                <li key={client.id}>
                  <Link to={`/clients/${client.id}`} className={`block-card tone tone-${TONES[i % TONES.length]} h-full min-h-48 justify-between gap-5 transition-transform duration-200 hover:-translate-y-1`}>
                    <span className="flex items-start justify-between gap-3">
                      <span className="client-name min-w-0">{client.fullName}</span>
                      <span className="material-symbols-outlined block-icon" aria-hidden>arrow_outward</span>
                    </span>
                    <span className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
                      {last ? (
                        <><span>Last trained<b className="block text-base">{fullDate(last.at)}</b></span><span>Lifted<b className="block text-base">{kg(last.volume)}</b></span></>
                      ) : (
                        <b className="text-base">No session yet</b>
                      )}
                      {client.biometrics[0] && <span>Weighs<b className="block text-base">{client.biometrics[0].weight} kg</b></span>}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
          {!shown.length && <div className="card"><Empty icon="search_off" title={`Nobody matches “${query}”`} /></div>}
        </section>
      ) : (
        <div className="card"><Empty icon="group_add" title="No clients yet">Athletes find you in the mobile app and send a request. It will show up here.</Empty></div>
      )}
    </div>
  );
};

const EditAccount: React.FC<{ account: Account; onClose: () => void; onSaved: () => void }> = ({ account, onClose, onSaved }) => {
  const [form, setForm] = useState({ fullName: account.fullName, email: account.email, role: account.role, password: '' });
  const [problem, setProblem] = useState('');
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api('PATCH', `/users/${account.id}`, { ...form, password: form.password || undefined });
      onSaved();
    } catch (error) {
      setProblem((error as Error).message);
    }
  };
  return (
    <Dialog title={`Edit ${account.fullName}`} onClose={onClose}>
      <form onSubmit={save} className="flex flex-col gap-4">
        <label className="label">Full name<input className="field" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} required /></label>
        <label className="label">Email<input className="field" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required /></label>
        <label className="label">
          Role
          <select className="field" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Account['role'] })}>
            {Object.entries(ROLES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label className="label">
          New password (optional)
          <input className="field" type="password" autoComplete="new-password" minLength={8} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        </label>
        {problem && <p role="alert" className="text-error">{problem}</p>}
        <button type="submit" className="btn-primary mt-2">Save</button>
      </form>
    </Dialog>
  );
};

const AllAccounts: React.FC<{ userId: string }> = ({ userId }) => {
  const { data, error, reload } = useApi<Account[]>('/users');
  const [query, setQuery] = useState('');
  const [role, setRole] = useState('');
  const [editing, setEditing] = useState<Account | null>(null);
  const [deleting, setDeleting] = useState<Account | null>(null);
  const [problem, setProblem] = useState('');

  useEffect(() => {
    window.addEventListener('user-added', reload);
    return () => window.removeEventListener('user-added', reload);
  }, [reload]);

  const remove = async (account: Account) => {
    setDeleting(null);
    setProblem('');
    try {
      await api('DELETE', `/users/${account.id}`);
      reload();
    } catch (e) {
      setProblem((e as Error).message);
    }
  };

  if (error) return <Problem message={error} onRetry={reload} />;
  if (!data) return <Loading />;
  const shown = data.filter((a) => (!role || a.role === role) && matches(query, a));

  return (
    <>
      {problem && <div className="mb-4"><Problem message={problem} /></div>}
      <section className="card !p-0">
        <div className="flex flex-wrap gap-3 border-b border-outline-variant p-4">
          <SearchField value={query} onChange={setQuery} />
          <select aria-label="Role" className="field max-w-40" value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="">All roles</option>
            {Object.entries(ROLES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
        <ul className="divide-y divide-outline-variant">
          {shown.map((account) => (
            <li key={account.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <Avatar name={account.fullName} />
              <Link to={account.role === 'USER' ? `/clients/${account.id}` : `/profile/${account.id}`} className="min-w-0 flex-1 basis-48 hover:underline">
                <span className="block font-semibold">{account.fullName}</span>
                <span className="block truncate text-on-surface-variant">{account.email}</span>
              </Link>
              <span className="pill">{ROLES[account.role]}</span>
              {!account.isVerified && <span className="pill pill-wait">Not verified</span>}
              <button type="button" className="icon-button" aria-label={`Edit ${account.fullName}`} onClick={() => setEditing(account)}><span className="material-symbols-outlined" aria-hidden>edit</span></button>
              <button type="button" className="icon-button disabled:opacity-30" aria-label={`Delete ${account.fullName}`} disabled={account.id === userId} onClick={() => setDeleting(account)}><span className="material-symbols-outlined" aria-hidden>delete</span></button>
            </li>
          ))}
          {!shown.length && <li><Empty icon="search_off" title="Nobody matches" /></li>}
        </ul>
      </section>
      {editing && <EditAccount account={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
      <NotificationModal isOpen={!!deleting} type="danger" title={`Delete ${deleting?.fullName}?`} message="Their workouts, measurements and messages are deleted too. This cannot be undone." confirmLabel="Delete account" onConfirm={() => deleting && remove(deleting)} onCancel={() => setDeleting(null)} />
    </>
  );
};

const ClientsList: React.FC = () => {
  const { user } = useAuth();
  if (!user) return null;
  const admin = user.role === 'ADMIN';
  return (
    <>
      <PageHeader athlete="kettlebell" tone="peach" title={admin ? 'People' : 'Clients'} note={admin ? 'Every account in FitSync' : 'Who trains with you, and when they were last here'} />
      {admin ? <AllAccounts userId={user.id} /> : <CoachClients userId={user.id} />}
    </>
  );
};

export default ClientsList;
