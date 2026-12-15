import React, { useState } from 'react';
import Avatar from '../components/Avatar';
import Dialog from '../components/Dialog';
import { api } from '../lib/api';
import { useApi } from '../lib/useApi';
import type { Candidate } from './types';

/** For a new group and for a new name. */
export const GroupNameDialog: React.FC<{ title: string; button: string; name?: string; onSave: (name: string) => Promise<void>; onClose: () => void }> = ({ title, button, name: before = '', onSave, onClose }) => {
  const [name, setName] = useState(before);
  const [problem, setProblem] = useState('');
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(name.trim()).catch((error: Error) => setProblem(error.message));
  };
  return (
    <Dialog title={title} onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <label className="label">Group name<input className="field" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} required autoFocus /></label>
        {problem && <p role="alert" className="text-error">{problem}</p>}
        <button type="submit" className="btn-primary">{button}</button>
      </form>
    </Dialog>
  );
};

export const InviteDialog: React.FC<{ groupId: string; userId: string; onClose: () => void }> = ({ groupId, userId, onClose }) => {
  const people = useApi<Candidate[]>(`/messages/candidates/${userId}`);
  const [result, setResult] = useState<Record<string, string>>({});
  const invite = async (id: string) => {
    const text = await api('POST', `/messages/groups/${groupId}/invite`, { inviteeId: id }).then(() => 'Invited', (error: Error) => error.message);
    setResult((all) => ({ ...all, [id]: text }));
  };
  return (
    <Dialog title="Invite to the group" onClose={onClose}>
      <ul className="max-h-96 overflow-y-auto">
        {people.data?.map((p) => (
          <li key={p.id} className="flex items-center gap-3 py-2.5">
            <Avatar name={p.fullName} />
            <span className="min-w-0 flex-1 truncate font-semibold">{p.fullName}</span>
            {result[p.id] ? <span role="status" className="text-on-surface-variant">{result[p.id]}</span> : <button type="button" className="btn-secondary" onClick={() => invite(p.id)}>Invite</button>}
          </li>
        ))}
        {people.data?.length === 0 && <li className="text-on-surface-variant">Connect with people first, then you can invite them.</li>}
      </ul>
    </Dialog>
  );
};
