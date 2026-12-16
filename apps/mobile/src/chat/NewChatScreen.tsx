import type { PersonCard } from '@fitsync/shared-types';
import React, { useState } from 'react';
import { View } from 'react-native';
import { api } from '../lib/api';
import { useUser } from '../lib/auth';
import { useApi } from '../lib/useApi';
import { useWork } from '../lib/useWork';
import type { Props } from '../navigation';
import { useTheme } from '../theme';
import { Button, Card, Empty, Field, Icon, Line, Loading, Note, PersonRow, Problem, Screen, Section, Text } from '../ui';

export type Candidate = PersonCard & { isOnline: boolean; close: boolean };
/** People to choose from, with a mark behind the chosen ones. */
export const Candidates: React.FC<{ people: Candidate[]; chosen?: string[]; onPress: (person: Candidate) => void }> = ({ people, chosen, onPress }) => {
  const { colors } = useTheme();
  return (
    <Card style={{ paddingVertical: 6 }}>
      {people.map((p, i) => (
        <View key={p.id}>
          {i > 0 && <Line />}
          <PersonRow name={p.fullName} photo={p.avatar} online={p.isOnline} note={p.role === 'TRAINER' ? 'Coach' : `@${p.username}`} onPress={() => onPress(p)}>
            {chosen && <View accessibilityLabel={chosen.includes(p.id) ? 'Chosen' : 'Not chosen'}><Icon name={chosen.includes(p.id) ? 'check-circle' : 'radio-button-unchecked'} size={28} color={chosen.includes(p.id) ? colors.primary : colors.faint} /></View>}
          </PersonRow>
        </View>
      ))}
    </Card>
  );
};

/** Choose one person to write to, or several for a group. */
const NewChatScreen: React.FC<Props<'NewChat'>> = ({ navigation, route }) => {
  const group = !!route.params?.group;
  const { id } = useUser();
  const people = useApi<Candidate[]>(`/messages/candidates/${id}`);
  const [name, setName] = useState('');
  const [chosen, setChosen] = useState<string[]>([]);
  const { note, run } = useWork();
  const press = (p: Candidate) => (group ? setChosen(chosen.includes(p.id) ? chosen.filter((x) => x !== p.id) : [...chosen, p.id]) : navigation.replace('Thread', { id: p.id, name: p.fullName, photo: p.avatar }));
  const create = () => run(async () => {
    const made = await api<{ id: string; name: string }>('POST', '/messages/groups', { name: name.trim() });
    // One person who cannot join must not stop the others.
    const answers = await Promise.allSettled(chosen.map((inviteeId) => api('POST', `/messages/groups/${made.id}/invite`, { inviteeId })));
    const refused = answers.find((a) => a.status === 'rejected');
    navigation.replace('Group', { groupId: made.id, message: refused ? (refused.reason as Error).message : undefined });
  });
  return (
    <Screen back photo={group ? 'full' : 'coach'} title={group ? 'New group' : 'New chat'} typing={group} footer={group ? <Button big label={chosen.length ? `Make the group and invite ${chosen.length}` : 'Make the group'} disabled={!name.trim()} onPress={create} /> : undefined}>
      <Note note={note} />
      {group && <Field label="Name of the group" value={name} maxLength={80} onChangeText={setName} placeholder="Monday lifters" />}
      <Section title={group ? 'Who do you invite?' : 'Who do you write to?'}>
        {group && <Text kind="small" color="quiet">They join when they accept. A coach can only join when they coach everybody in the group.</Text>}
        <Problem message={people.error} onRetry={people.reload} />
        {!people.data && !people.error && <Loading />}
        {people.data && (people.data.length ? <Candidates people={people.data} chosen={group ? chosen : undefined} onPress={press} /> : <Card><Empty icon="group-add" title="Nobody yet" note="Follow people or find a coach, then you can write to them." action={{ label: 'Find people', onPress: () => navigation.navigate('FindPeople') }} /></Card>)}
      </Section>
    </Screen>
  );
};

export default NewChatScreen;
