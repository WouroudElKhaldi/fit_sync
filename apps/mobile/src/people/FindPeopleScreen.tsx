import type { FoundPerson, PersonCard } from '@fitsync/shared-types';
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { api } from '../lib/api';
import { useUser } from '../lib/auth';
import type { PendingConnection, PendingInvitation } from '../lib/types';
import { useApi } from '../lib/useApi';
import { useWork } from '../lib/useWork';
import type { Props } from '../navigation';
import { Button, Card, Empty, Field, Loading, Note, PersonRow, Problem, Screen, Section } from '../ui';
import PersonList from './PersonList';

const Answer: React.FC<{ onAnswer: (yes: boolean) => Promise<unknown> }> = ({ onAnswer }) => (
  <View style={{ flexDirection: 'row', gap: 10 }}>
    <Button look="plain" label="Decline" onPress={() => onAnswer(false)} style={{ flex: 1 }} />
    <Button label="Accept" onPress={() => onAnswer(true)} style={{ flex: 1 }} />
  </View>
);

/** Everything that waits for your answer, then everybody you can find. */
export function useWaiting() {
  const { id } = useUser();
  const follows = useApi<{ createdAt: string; follower: PersonCard }[]>('/social/requests');
  const connections = useApi<PendingConnection[]>(`/messages/connections/pending/${id}`);
  const invitations = useApi<PendingInvitation[]>(`/messages/invitations/${id}`);
  return { follows, connections, invitations, count: (follows.data?.length ?? 0) + (connections.data?.length ?? 0) + (invitations.data?.length ?? 0), reload: () => Promise.all([follows.reload(), connections.reload(), invitations.reload()]) };
}

const FindPeopleScreen: React.FC<Props<'FindPeople'>> = ({ navigation }) => {
  const waiting = useWaiting();
  const { note, run } = useWork();
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setQuery(text.trim()), 300);
    return () => clearTimeout(timer);
  }, [text]);
  const searching = query.length > 1;
  const people = useApi<FoundPerson[]>(`/social/people${searching ? `?q=${encodeURIComponent(query)}` : ''}`);
  const status = (yes: boolean) => ({ status: yes ? 'ACCEPTED' : 'REJECTED' });
  const answer = (work: () => Promise<unknown>) => run(async () => { await work(); await waiting.reload(); });
  const open = (userId: string) => navigation.navigate('Profile', { userId });

  return (
    <Screen back athlete="kettlebell" tone="mint" title="People">
      <Note note={note} />
      {waiting.count > 0 && (
        <Section title="Waiting for you">
          {waiting.follows.data?.map(({ follower: p }) => <Card key={p.id} style={{ gap: 12 }}><PersonRow name={p.fullName} photo={p.avatar} note="Wants to follow you" onPress={() => open(p.id)} /><Answer onAnswer={(yes) => answer(() => api(yes ? 'POST' : 'DELETE', `/social/requests/${p.id}`))} /></Card>)}
          {waiting.connections.data?.map((c) => <Card key={c.id} style={{ gap: 12 }}><PersonRow name={c.requester.fullName} photo={c.requester.avatar} note={c.requester.role === 'USER' ? 'Wants you as their coach' : 'Wants to connect'} onPress={() => open(c.requester.id)} /><Answer onAnswer={(yes) => answer(() => api('PATCH', `/messages/connections/${c.id}/respond`, status(yes)))} /></Card>)}
          {waiting.invitations.data?.map((i) => <Card key={i.id} style={{ gap: 12 }}><PersonRow name={i.group.name} note={`${i.group.createdBy.fullName} invites you to this group`} /><Answer onAnswer={(yes) => answer(() => api('PATCH', `/messages/invitations/${i.id}/respond`, status(yes)))} /></Card>)}
        </Section>
      )}
      <Field label="Find people" placeholder="Name or username" value={text} onChangeText={setText} autoCapitalize="none" autoCorrect={false} returnKeyType="search" />
      <Section title={searching ? 'Found' : 'You may know'}>
        <Problem message={people.error} onRetry={people.reload} />
        {!people.data && !people.error && <Loading />}
        {people.data && (people.data.length ? <PersonList people={people.data} onProblem={(message) => void run(() => Promise.reject(new Error(message)))} /> : <Card><Empty icon="person-search" title={searching ? 'Nobody with this name' : 'Search for a name'} /></Card>)}
      </Section>
    </Screen>
  );
};

export default FindPeopleScreen;
