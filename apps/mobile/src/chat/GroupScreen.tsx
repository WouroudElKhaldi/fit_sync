import type { PersonCard } from '@fitsync/shared-types';
import React, { useState } from 'react';
import { View } from 'react-native';
import { api } from '../lib/api';
import { useUser } from '../lib/auth';
import { count } from '../lib/format';
import { useApi } from '../lib/useApi';
import { useWork } from '../lib/useWork';
import Sheet from '../library/Sheet';
import type { Props } from '../navigation';
import { Button, Card, confirm, Empty, Field, IconButton, Line, Loading, Note, PersonRow, Pill, Problem, Screen, Section } from '../ui';
import { Candidates, type Candidate } from './NewChatScreen';

interface Group { id: string; name: string; createdById: string; members: { status: 'PENDING' | 'ACCEPTED'; user: PersonCard }[] }

/** Who is in the group, and who still has to answer. */
const GroupScreen: React.FC<Props<'Group'>> = ({ navigation, route }) => {
  const { groupId, message } = route.params;
  const { id } = useUser();
  const { data, error, reload } = useApi<Group>(`/messages/groups/${groupId}`);
  const people = useApi<Candidate[]>(`/messages/candidates/${id}`);
  const [inviting, setInviting] = useState(false);
  const [name, setName] = useState<string | null>(null);
  const { note, run } = useWork();
  if (!data) return <Screen back photo="full" title="Group">{error ? <Problem message={error} onRetry={reload} /> : <Loading />}</Screen>;

  const mine = data.createdById === id;
  const inside = new Set(data.members.map((m) => m.user.id));
  const free = people.data?.filter((p) => !inside.has(p.id)) ?? [];
  const invite = (p: Candidate) => {
    setInviting(false);
    void run(async () => { await api('POST', `/messages/groups/${groupId}/invite`, { inviteeId: p.id }); await reload(); }, `${p.fullName} is invited.`);
  };
  const remove = async (p: PersonCard) => {
    if (await confirm(`Remove ${p.fullName}?`, 'They no longer see this group.', 'Remove')) await run(async () => { await api('DELETE', `/messages/groups/${groupId}/members/${p.id}`); await reload(); });
  };
  const away = async () => {
    if (!(await confirm(mine ? 'Delete this group?' : 'Leave this group?', mine ? 'The messages are deleted for everybody.' : 'You have to be invited to come back.', mine ? 'Delete' : 'Leave'))) return;
    if (await run(() => api('DELETE', mine ? `/messages/groups/${groupId}` : `/messages/groups/${groupId}/members/${id}`))) navigation.popToTop();
  };
  return (
    <Screen back photo="full" title={data.name} note={count(data.members.filter((m) => m.status === 'ACCEPTED').length, 'member')} footer={<Button big icon="forum" label="Open the chat" onPress={() => navigation.popTo('Thread', { id: groupId, name: data.name, isGroup: true })} />}>
      <Note note={note ?? (message ? { text: message, good: false } : null)} />
      {mine && (
        <Card style={{ gap: 12 }}>
          <Field label="Name" value={name ?? data.name} maxLength={80} onChangeText={setName} />
          {name !== null && name.trim() !== data.name && <Button label="Save the name" disabled={!name.trim()} onPress={() => run(async () => { await api('PATCH', `/messages/groups/${groupId}`, { name: name.trim() }); await reload(); setName(null); }, 'Saved.')} />}
        </Card>
      )}
      <Section title="Members" action={{ label: 'Invite', onPress: () => setInviting(true) }}>
        <Card style={{ paddingVertical: 6 }}>
          {data.members.map(({ user, status }, i) => (
            <View key={user.id}>
              {i > 0 && <Line />}
              <PersonRow name={user.id === id ? `${user.fullName} (you)` : user.fullName} photo={user.avatar} note={user.id === data.createdById ? 'Made this group' : user.role === 'TRAINER' ? 'Coach' : `@${user.username}`} onPress={() => navigation.navigate('Profile', { userId: user.id })}>
                {status === 'PENDING' && <Pill label="Invited" tone="wait" />}
                {mine && user.id !== id && <IconButton size={40} icon="close" label={`Remove ${user.fullName}`} onPress={() => void remove(user)} />}
              </PersonRow>
            </View>
          ))}
        </Card>
      </Section>
      <Button look="danger" label={mine ? 'Delete group' : 'Leave group'} onPress={away} />
      <Sheet open={inviting} title="Invite" onClose={() => setInviting(false)}>{free.length ? <Candidates people={free} onPress={invite} /> : <Empty icon="group" title="Everybody you know is already here" />}</Sheet>
    </Screen>
  );
};

export default GroupScreen;
