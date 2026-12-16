import React, { useState } from 'react';
import { api } from '../lib/api';
import type { UserDetails } from '../lib/types';

const WHO = { EVERYONE: 'Everyone', FOLLOWERS: 'Followers', NO_ONE: 'No one' };
const FOLLOW = { EVERYONE: 'Everyone', ASK: 'Only who I accept', NO_ONE: 'No one' };
type Key = 'messagesFrom' | 'followsFrom' | 'commentsFrom';
const ROWS: [key: Key, label: string, options: Record<string, string>][] = [['messagesFrom', 'Who can message me', WHO], ['followsFrom', 'Who can follow me', FOLLOW], ['commentsFrom', 'Who can comment on my posts', WHO]];

/** Every choice is saved at once. If the server says no, it goes back. */
const PrivacyCard: React.FC<{ account: UserDetails }> = ({ account }) => {
  const [value, setValue] = useState(account);
  const [problem, setProblem] = useState('');
  const change = (changes: Partial<UserDetails>) => {
    const before = value;
    setValue({ ...value, ...changes });
    setProblem('');
    api('PATCH', `/users/${account.id}`, changes).catch((error: Error) => { setValue(before); setProblem(error.message); });
  };
  const toggle = (label: string, note: string, on: boolean, set: (on: boolean) => void) => (
    <label className="flex cursor-pointer items-center gap-4">
      <span className="flex-1"><span className="block font-semibold">{label}</span><span className="block text-on-surface-variant">{note}</span></span>
      <input type="checkbox" role="switch" className="switch" checked={on} onChange={(e) => set(e.target.checked)} />
    </label>
  );
  return (
    <section className="card flex flex-col gap-4">
      <h2>Privacy</h2>
      {toggle('Private profile', value.isPublic ? 'Everyone can see your finished workouts.' : 'Only followers you accept see your finished workouts.', !value.isPublic, (on) => change({ isPublic: !on }))}
      {ROWS.map(([key, label, options]) => (
        <label key={key} className="label">{label}<select className="field" value={value[key]} onChange={(e) => change({ [key]: e.target.value })}>{Object.entries(options).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
      ))}
      {toggle('Show me in the ranking of everyone', 'Others see your name, your photo and your points. From 18 years.', value.onLeaderboard, (onLeaderboard) => change({ onLeaderboard }))}
      {problem && <p role="alert" className="text-error">{problem}</p>}
    </section>
  );
};

export default PrivacyCard;
