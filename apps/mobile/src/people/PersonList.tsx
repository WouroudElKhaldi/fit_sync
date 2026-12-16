import type { FoundPerson } from '@fitsync/shared-types';
import { useNavigation } from '@react-navigation/native';
import React from 'react';
import { View } from 'react-native';
import { useUser } from '../lib/auth';
import { Card, Line, PersonRow } from '../ui';
import FollowButton from './FollowButton';

/** People with a follow button each. */
const PersonList: React.FC<{ people: FoundPerson[]; onProblem?: (message: string) => void }> = ({ people, onProblem }) => {
  const navigation = useNavigation();
  const me = useUser().id;
  return (
    <Card style={{ paddingVertical: 6 }}>
      {people.map((p, i) => (
        <View key={p.id}>
          {i > 0 && <Line />}
          <PersonRow name={p.fullName} photo={p.avatar} note={`@${p.username}${p.role === 'TRAINER' ? ', coach' : ''}`} onPress={() => navigation.navigate('Profile', { userId: p.id })}>
            {p.id !== me && <FollowButton id={p.id} name={p.fullName.split(' ')[0]} isPublic={p.isPublic} following={p.following} onProblem={onProblem} style={{ minHeight: 44, paddingHorizontal: 16 }} />}
          </PersonRow>
        </View>
      ))}
    </Card>
  );
};

export default PersonList;
