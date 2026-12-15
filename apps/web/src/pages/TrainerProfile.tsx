import React, { useState } from 'react';
import { useParams } from 'react-router-dom';
import Avatar from '../components/Avatar';
import { Empty, Loading, Problem } from '../components/Page';
import TagInput from '../components/TagInput';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { count } from '../lib/format';
import type { TrainerProfile as Profile, UserDetails } from '../lib/types';
import { useApi } from '../lib/useApi';

const NEW: Profile = { bio: '', education: '', certifications: [], specialties: [], rating: 0, reviewCount: 0, marketplaceActive: true, price: null, priceUnit: 'session' };

const EditProfile: React.FC<{ person: UserDetails; onDone: (saved?: UserDetails) => void }> = ({ person, onDone }) => {
  const coach = person.role === 'TRAINER';
  const [fullName, setFullName] = useState(person.fullName);
  const [bio, setBio] = useState((coach ? person.trainerProfile?.bio : person.bio) ?? '');
  const [profile, setProfile] = useState<Profile>(person.trainerProfile ?? NEW);
  const [problem, setProblem] = useState('');
  const change = (next: Partial<Profile>) => setProfile({ ...profile, ...next });

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const { education, certifications, specialties, marketplaceActive, price, priceUnit } = profile;
    const coaching = { bio, education, certifications, specialties, marketplaceActive, price, priceUnit };
    try {
      onDone(await api<UserDetails>('PATCH', `/users/${person.id}`, { fullName, ...(coach ? { trainerProfile: coaching } : { bio }) }));
    } catch (error) {
      setProblem((error as Error).message);
    }
  };

  return (
    <form onSubmit={save} className="card flex max-w-2xl flex-col gap-5">
      <label className="label">Full name<input className="field" value={fullName} onChange={(e) => setFullName(e.target.value)} required /></label>
      <label className="label">About you<textarea className="field" rows={4} maxLength={2000} value={bio} onChange={(e) => setBio(e.target.value)} /></label>
      {coach && (
        <>
          <label className="label">Education<input className="field" maxLength={500} value={profile.education ?? ''} onChange={(e) => change({ education: e.target.value })} /></label>
          <TagInput label="Certifications" values={profile.certifications} onChange={(certifications) => change({ certifications })} />
          <TagInput label="Specialties" values={profile.specialties} onChange={(specialties) => change({ specialties })} />
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="label">Price (USD)<input className="field" type="number" min={0} step={0.5} value={profile.price ?? ''} onChange={(e) => change({ price: e.target.value === '' ? null : Number(e.target.value) })} /></label>
            <label className="label">
              For each
              <select className="field" value={profile.priceUnit ?? 'session'} onChange={(e) => change({ priceUnit: e.target.value })}>
                {['session', 'hour', 'week', 'month'].map((unit) => <option key={unit}>{unit}</option>)}
              </select>
            </label>
          </div>
          <label className="flex items-center gap-3 font-medium">
            <input type="checkbox" className="size-5 accent-[var(--color-primary)]" checked={profile.marketplaceActive} onChange={(e) => change({ marketplaceActive: e.target.checked })} />
            Athletes can find me in the app
          </label>
        </>
      )}
      {problem && <p role="alert" className="text-error">{problem}</p>}
      <div className="flex gap-3">
        <button type="submit" className="btn-primary">Save</button>
        <button type="button" className="btn-secondary" onClick={() => onDone()}>Cancel</button>
      </div>
    </form>
  );
};

const Tags: React.FC<{ title: string; items: string[] }> = ({ title, items }) => (
  <div>
    <h3 className="mb-2">{title}</h3>
    {items.length ? (
      <ul className="flex flex-wrap gap-2">{items.map((item) => <li key={item} className="pill">{item}</li>)}</ul>
    ) : (
      <p className="text-on-surface-variant">None yet</p>
    )}
  </div>
);

const TrainerProfile: React.FC = () => {
  const { id } = useParams();
  const { user, updateUserLocal } = useAuth();
  const own = !id || id === user?.id;
  // You and the admin see the whole account. Anyone else sees what a coach made public.
  const full = own || user?.role === 'ADMIN';
  const account = useApi<UserDetails>(full ? `/users/${id ?? user?.id}` : null);
  const shared = useApi<Profile & { user: { fullName: string } }>(full ? null : `/trainer-profiles/${id}`);
  const [editing, setEditing] = useState(false);

  if (account.error) return <Problem message={account.error} onRetry={account.reload} />;
  if (shared.error) return <Problem message="This person has no public profile." />;
  const name = account.data?.fullName ?? shared.data?.user.fullName;
  if (!name) return <Loading />;
  const profile = account.data?.trainerProfile ?? shared.data ?? null;
  const bio = profile?.bio || account.data?.bio;

  const done = (saved?: UserDetails) => {
    setEditing(false);
    if (!saved) return;
    account.setData((before) => (before ? { ...before, ...saved } : saved));
    if (own && user) updateUserLocal({ ...user, fullName: saved.fullName });
  };

  if (editing && account.data) {
    return (
      <>
        <h1 className="mb-6">Edit profile</h1>
        <EditProfile person={account.data} onDone={done} />
      </>
    );
  }
  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <div className="flex flex-wrap items-center gap-4">
        <Avatar name={name} large />
        <div className="min-w-0 flex-1 basis-52">
          <h1>{name}</h1>
          {profile && (
            <p className="text-on-surface-variant">
              {profile.reviewCount ? `Rated ${profile.rating} of 5 by ${count(profile.reviewCount, 'athlete')}` : 'No ratings yet'}
              {profile.price !== null && ` · $${profile.price} a ${profile.priceUnit ?? 'session'}`}
            </p>
          )}
        </div>
        {full && <button type="button" className="btn-primary" onClick={() => setEditing(true)}>Edit profile</button>}
      </div>
      {profile && !profile.marketplaceActive && <p className="card">Hidden: athletes cannot find this profile in the app.</p>}
      <section className="card flex flex-col gap-6">
        {bio ? <p className="max-w-prose whitespace-pre-line">{bio}</p> : <Empty icon="edit_note" title="Nothing written yet">{own && 'A few words about you help people know who they talk to.'}</Empty>}
        {profile && (
          <>
            <div>
              <h3 className="mb-2">Education</h3>
              <p className={profile.education ? '' : 'text-on-surface-variant'}>{profile.education || 'None yet'}</p>
            </div>
            <Tags title="Certifications" items={profile.certifications} />
            <Tags title="Specialties" items={profile.specialties} />
          </>
        )}
      </section>
    </div>
  );
};

export default TrainerProfile;
