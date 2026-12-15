import React, { useEffect, useState } from 'react';
import Avatar from '../components/Avatar';
import Dialog from '../components/Dialog';
import { api } from '../lib/api';
import { useApi } from '../lib/useApi';
import type { Candidate, OpenChat } from './types';

interface Found { id: string; fullName: string; role: string; connectionStatus: 'NONE' | 'PENDING_SENT' | 'PENDING_RECEIVED' | 'CONNECTED'; connectionId?: string }
export interface PendingConnection { id: string; requester: { id: string; fullName: string } }
export interface PendingInvitation { id: string; group: { name: string; createdBy: { fullName: string } } }

const Row: React.FC<{ name: string; note?: string; children: React.ReactNode }> = ({ name, note, children }) => (
  <li className="flex items-center gap-3 py-2.5">
    <Avatar name={name} />
    <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{name}</span>{note && <span className="block truncate text-on-surface-variant">{note}</span>}</span>
    {children}
  </li>
);

interface Props { userId: string; connections: PendingConnection[]; invitations: PendingInvitation[]; onChange: () => void; onChat: (chat: OpenChat) => void; onClose: () => void }

/** Answer who is waiting, write to someone you know, or find another coach. */
const PeopleDialog: React.FC<Props> = ({ userId, connections, invitations, onChange, onChat, onClose }) => {
  const [text, setText] = useState('');
  const [search, setSearch] = useState('');
  const [problem, setProblem] = useState('');
  const known = useApi<Candidate[]>(`/messages/candidates/${userId}`);
  const found = useApi<Found[]>(`/messages/connections/discovery/${userId}?search=${encodeURIComponent(search)}`);
  useEffect(() => {
    const timer = setTimeout(() => setSearch(text.trim()), 250);
    return () => clearTimeout(timer);
  }, [text]);

  const run = async (job: Promise<unknown>) => {
    setProblem('');
    try {
      await job;
      known.reload();
      found.reload();
      onChange();
    } catch (error) {
      setProblem((error as Error).message);
    }
  };
  const answer = (path: string) => (
    <>
      <button type="button" className="btn-secondary" onClick={() => run(api('PATCH', path, { status: 'REJECTED' }))}>Decline</button>
      <button type="button" className="btn-primary" onClick={() => run(api('PATCH', path, { status: 'ACCEPTED' }))}>Accept</button>
    </>
  );
  const matches = (name: string) => name.toLowerCase().includes(search.toLowerCase());
  const friends = (known.data ?? []).filter((p) => matches(p.fullName));
  const strangers = (found.data ?? []).filter((p) => p.connectionStatus !== 'CONNECTED' && p.connectionStatus !== 'PENDING_RECEIVED');

  return (
    <Dialog title="People" onClose={onClose} width="max-w-lg">
      {(connections.length > 0 || invitations.length > 0) && (
        <section className="mb-5">
          <h3>Waiting for you</h3>
          <ul>
            {connections.map((c) => <Row key={c.id} name={c.requester.fullName} note="Wants to connect">{answer(`/messages/connections/${c.id}/respond`)}</Row>)}
            {invitations.map((i) => <Row key={i.id} name={i.group.name} note={`Group by ${i.group.createdBy.fullName}`}>{answer(`/messages/invitations/${i.id}/respond`)}</Row>)}
          </ul>
        </section>
      )}
      <input type="search" aria-label="Find a person" placeholder="Find a person" className="field mb-4" value={text} onChange={(e) => setText(e.target.value)} />
      {problem && <p role="alert" className="mb-3 text-error">{problem}</p>}
      {friends.length > 0 && (
        <section className="mb-4">
          <h3>People you know</h3>
          <ul className="max-h-60 overflow-y-auto">
            {friends.map((p) => <Row key={p.id} name={p.fullName} note={p.role === 'USER' ? 'Athlete' : 'Coach'}><button type="button" className="btn-secondary" onClick={() => onChat({ id: p.id, name: p.fullName, isGroup: false, isOnline: p.isOnline })}>Write</button></Row>)}
          </ul>
        </section>
      )}
      <section>
        <h3>Other coaches</h3>
        <ul className="max-h-60 overflow-y-auto">
          {strangers.map((p) => (
            <Row key={p.id} name={p.fullName}>
              {p.connectionStatus === 'PENDING_SENT' ? <span className="pill">Asked</span> : <button type="button" className="btn-secondary" onClick={() => run(api('POST', '/messages/connections/request', { addresseeId: p.id }))}>Connect</button>}
            </Row>
          ))}
          {found.data && !strangers.length && <li className="py-3 text-on-surface-variant">Nobody new found.</li>}
        </ul>
      </section>
    </Dialog>
  );
};

export default PeopleDialog;
