import React, { useState } from 'react';
import NotificationModal from '../components/NotificationModal';
import { Loading, PageHeader, Problem } from '../components/Page';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { count } from '../lib/format';
import type { UserDetails } from '../lib/types';
import { useApi } from '../lib/useApi';

const REMINDERS = [15, 30, 60, 120, 1440];
const reminderLabel = (minutes: number) => {
  if (minutes === 1440) return '1 day';
  return minutes >= 60 && minutes % 60 === 0 ? count(minutes / 60, 'hour') : count(minutes, 'minute');
};

const SettingsForm: React.FC<{ title: string; onSave: () => Promise<unknown>; children: React.ReactNode }> = ({ title, onSave, children }) => {
  const [state, setState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [problem, setProblem] = useState('');
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setState('saving');
    setProblem('');
    try {
      await onSave();
      setState('saved');
    } catch (error) {
      setState('idle');
      setProblem((error as Error).message);
    }
  };
  return (
    <form onSubmit={submit} onChange={() => setState('idle')} className="card flex flex-col gap-4">
      <h2>{title}</h2>
      {children}
      {problem && <p role="alert" className="text-error">{problem}</p>}
      <div className="flex items-center gap-3">
        <button type="submit" disabled={state === 'saving'} className="btn-primary">{state === 'saving' ? 'Saving…' : 'Save'}</button>
        {state === 'saved' && <span role="status" className="text-good">Saved</span>}
      </div>
    </form>
  );
};

const Settings: React.FC<{ account: UserDetails }> = ({ account }) => {
  const { user, updateUserLocal, logout } = useAuth();
  const [details, setDetails] = useState({ email: account.email, username: account.username });
  const [choices, setChoices] = useState({ weightUnit: account.weightUnit, lengthUnit: account.lengthUnit, notificationLeadMinutes: account.notificationLeadMinutes });
  const [password, setPassword] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [problem, setProblem] = useState('');

  const save = async (changes: object) => {
    const saved = await api<UserDetails>('PATCH', `/users/${account.id}`, changes);
    if (user) updateUserLocal({ ...user, email: saved.email, username: saved.username, weightUnit: saved.weightUnit, lengthUnit: saved.lengthUnit });
  };
  const remove = async () => {
    setDeleting(false);
    try {
      await api('DELETE', `/users/${account.id}`);
      logout();
    } catch (error) {
      setProblem((error as Error).message);
    }
  };

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <SettingsForm title="Account" onSave={() => save(details)}>
        <label className="label">Email<input className="field" type="email" value={details.email} onChange={(e) => setDetails({ ...details, email: e.target.value })} required /></label>
        <label className="label">Username<input className="field" minLength={3} value={details.username} onChange={(e) => setDetails({ ...details, username: e.target.value })} required /></label>
      </SettingsForm>
      <SettingsForm title="Units and reminders" onSave={() => save(choices)}>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="label">
            Weight
            <select className="field" value={choices.weightUnit} onChange={(e) => setChoices({ ...choices, weightUnit: e.target.value as 'KG' | 'LB' })}>
              <option value="KG">Kilograms</option>
              <option value="LB">Pounds</option>
            </select>
          </label>
          <label className="label">
            Length
            <select className="field" value={choices.lengthUnit} onChange={(e) => setChoices({ ...choices, lengthUnit: e.target.value as 'CM' | 'IN' })}>
              <option value="CM">Centimetres</option>
              <option value="IN">Inches</option>
            </select>
          </label>
        </div>
        <label className="label">
          Remind me before a workout
          <select className="field" value={choices.notificationLeadMinutes} onChange={(e) => setChoices({ ...choices, notificationLeadMinutes: Number(e.target.value) })}>
            {[...new Set([...REMINDERS, account.notificationLeadMinutes])].sort((a, b) => a - b).map((m) => <option key={m} value={m}>{reminderLabel(m)}</option>)}
          </select>
        </label>
      </SettingsForm>
      <SettingsForm title="Password" onSave={() => save({ password }).then(() => setPassword(''))}>
        <label className="label">
          New password
          <input className="field" type="password" autoComplete="new-password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} required />
          <span className="text-xs font-normal text-on-surface-variant">8 characters or more</span>
        </label>
      </SettingsForm>
      <section className="card flex flex-wrap items-center justify-between gap-4">
        <div><h2>Delete account</h2><p className="text-on-surface-variant">Everything you made here is deleted for good.</p></div>
        <button type="button" className="btn-danger" onClick={() => setDeleting(true)}>Delete account</button>
        {problem && <p role="alert" className="w-full text-error">{problem}</p>}
      </section>
      <NotificationModal isOpen={deleting} type="danger" title="Delete your account?" message="Your profile, workouts and messages are deleted. This cannot be undone." confirmLabel="Delete my account" onConfirm={remove} onCancel={() => setDeleting(false)} />
    </div>
  );
};

const AccountSettings: React.FC = () => {
  const { user } = useAuth();
  const { data, error, reload } = useApi<UserDetails>(`/users/${user?.id}`);
  return (
    <>
      <PageHeader photo="squat" title="Settings" note="Your account, units and password" />
      {error ? <Problem message={error} onRetry={reload} /> : data ? <Settings account={data} /> : <Loading />}
    </>
  );
};

export default AccountSettings;
