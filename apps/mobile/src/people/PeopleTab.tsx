import { useNavigation } from '@react-navigation/native';
import React, { useState } from 'react';
import { NewsButton } from '../account/HeaderActions';
import Chats from '../chat/Chats';
import { INK } from '../theme';
import { Card, Choice, Icon, IconButton, Screen, Text } from '../ui';
import { Enter } from '../ui/motion';
import { useWaiting } from './FindPeopleScreen';
import Posts from './Posts';
import Ranking from './Ranking';

type Part = 'posts' | 'chats' | 'ranking';

/** Everything with other people in it. */
const PeopleTab: React.FC = () => {
  const navigation = useNavigation();
  const [part, setPart] = useState<Part>('posts');
  const [round, setRound] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const { count, reload } = useWaiting();
  const refresh = () => {
    setRefreshing(true);
    setRound((n) => n + 1);
    void reload().finally(() => setRefreshing(false));
  };
  return (
    <Screen athlete="curls" tone="lilac" title="People" refresh={{ refreshing, refresh }} actions={<><IconButton icon="person-search" label="Find people" color={INK} onPress={() => navigation.navigate('FindPeople')} /><NewsButton /></>}>
      <Choice options={[{ value: 'posts', label: 'Posts' }, { value: 'chats', label: 'Chats' }, { value: 'ranking', label: 'Ranking' }]} value={part} onChange={(next) => setPart(next as Part)} />
      {count > 0 && <Card tone="peach" onPress={() => navigation.navigate('FindPeople')} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 14 }}><Text kind="strong" color={INK} style={{ flex: 1 }}>{count === 1 ? 'One request waits for your answer' : `${count} requests wait for your answer`}</Text><Icon name="chevron-right" color={INK} /></Card>}
      <Enter key={`${part}${round}`} from={{ y: 16 }}>
        {part === 'posts' && <Posts path="/social/feed" empty={{ icon: 'dynamic-feed', title: 'Nothing here yet', note: 'Follow people to see their workouts. Yours show up when you finish a planned one.', action: { label: 'Find people', onPress: () => navigation.navigate('FindPeople') } }} />}
        {part === 'chats' && <Chats />}
        {part === 'ranking' && <Ranking />}
      </Enter>
    </Screen>
  );
};

export default PeopleTab;
