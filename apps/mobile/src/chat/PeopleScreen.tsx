import React, { useState } from 'react';
import { View } from 'react-native';
import { api } from '../lib/api';
import { useUser } from '../lib/auth';
import type { PendingConnection, PendingInvitation, Person } from '../lib/types';
import { useApi } from '../lib/useApi';
import type { Props } from '../navigation';
import { Button, Card, Empty, Loading, PersonRow, Problem, Screen, Section } from '../ui';

const Answer: React.FC<{ onAnswer: (status: 'ACCEPTED' | 'REJECTED') => Promise<void> }> = ({ onAnswer }) => (
  <View style={{ flexDirection: 'row', gap: 10 }}>
    <Button look="plain" label="Decline" onPress={() => onAnswer('REJECTED')} style={{ flex: 1 }} />
    <Button label="Accept" onPress={() => onAnswer('ACCEPTED')} style={{ flex: 1 }} />
  </View>
);

/** Who is waiting for your answer, and who you can write to. */
const PeopleScreen: React.FC<Props<'People'>> = ({ navigation }) => {
  const { id, role } = useUser();
  const connections = useApi<PendingConnection[]>(`/messages/connections/pending/${id}`);
  const invitations = useApi<PendingInvitation[]>(`/messages/invitations/${id}`);
  const people = useApi<(Person & { role: string; isOnline: boolean })[]>(`/messages/candidates/${id}`);
  const [problem, setProblem] = useState<string | null>(null);

  const answer = (path: string) => async (status: 'ACCEPTED' | 'REJECTED') => {
    setProblem(null);
    try {
      await api('PATCH', path, { status });
      await Promise.all([connections.reload(), invitations.reload(), people.reload()]);
    } catch (error) {
      setProblem((error as Error).message);
    }
  };
  const waiting = (connections.data?.length ?? 0) + (invitations.data?.length ?? 0) > 0;

  return (
    <Screen back athlete="kettlebell" tone="mint" title="People">
      <Problem message={problem ?? people.error} onRetry={people.reload} />
      {waiting && (
        <Section title="Waiting for you">
          {connections.data?.map((c) => <Card key={c.id} style={{ gap: 12 }}><PersonRow name={c.requester.fullName} note={c.requester.role === 'USER' ? 'Wants you as their coach' : 'Wants to connect'} /><Answer onAnswer={answer(`/messages/connections/${c.id}/respond`)} /></Card>)}
          {invitations.data?.map((i) => <Card key={i.id} style={{ gap: 12 }}><PersonRow name={i.group.name} note={`Group by ${i.group.createdBy.fullName}`} /><Answer onAnswer={answer(`/messages/invitations/${i.id}/respond`)} /></Card>)}
        </Section>
      )}
      <Section title="People you know">
        {!people.data && !people.error && <Loading />}
        {people.data && (
          <Card>
            {people.data.map((p) => <PersonRow key={p.id} name={p.fullName} online={p.isOnline} note={p.role === 'USER' ? 'Athlete' : 'Coach'} onPress={() => navigation.navigate('Thread', { id: p.id, name: p.fullName })} />)}
            {!people.data.length && <Empty icon="group-add" title="Nobody yet" note={role === 'USER' ? 'Ask a coach, and you can write to each other.' : 'Athletes who train with you show up here.'} />}
          </Card>
        )}
      </Section>
    </Screen>
  );
};

export default PeopleScreen;
