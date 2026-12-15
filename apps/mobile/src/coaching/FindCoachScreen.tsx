import { useNavigation } from '@react-navigation/native';
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useUser } from '../lib/auth';
import type { CoachProfile, Person } from '../lib/types';
import { useApi } from '../lib/useApi';
import { INK, LILAC } from '../theme';
import { Button, Card, Empty, Field, Icon, Loading, PersonRow, Pill, Problem, Screen, Section, Text } from '../ui';

export const priceOf = (coach: CoachProfile) => (coach.price === null ? null : `$${coach.price} a ${coach.priceUnit ?? 'session'}`);

const FindCoachScreen: React.FC = () => {
  const user = useUser();
  const navigation = useNavigation();
  const me = useApi<{ trainer: Person | null }>(`/users/${user.id}`);
  const [text, setText] = useState('');
  const [search, setSearch] = useState('');
  const { data, error, reload } = useApi<CoachProfile[]>(`/trainer-profiles?search=${encodeURIComponent(search)}`);
  useEffect(() => {
    const timer = setTimeout(() => setSearch(text.trim()), 300);
    return () => clearTimeout(timer);
  }, [text]);
  const mine = me.data?.trainer;

  return (
    <Screen back photo="squat" title={mine ? 'Your coach' : 'Find a coach'}>
      {mine && (
        <Card style={{ backgroundColor: LILAC, borderWidth: 0, gap: 14 }}>
          <View><Text kind="small" color={INK}>You train with</Text><Text kind="wall" color={INK} style={{ fontSize: 38, lineHeight: 38 }}>{mine.fullName}</Text></View>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button look="ink" icon="forum" label="Write" onPress={() => navigation.navigate('Thread', { id: mine.id, name: mine.fullName })} style={{ flex: 1 }} />
            <Button look="ink" label="Profile" onPress={() => navigation.navigate('CoachProfile', { userId: mine.id })} style={{ flex: 1 }} />
          </View>
        </Card>
      )}
      <Section title={mine ? 'All coaches' : 'Coaches'}>
        <Field label="Name or specialty" value={text} onChangeText={setText} autoCorrect={false} />
        <Problem message={error} onRetry={reload} />
        {!data && !error && <Loading />}
        {data?.map((coach) => (
          <Card key={coach.userId} onPress={() => navigation.navigate('CoachProfile', { userId: coach.userId })} style={{ gap: 10 }}>
            <PersonRow name={coach.user.fullName} note={priceOf(coach)}>
              {coach.reviewCount > 0 && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}><Icon name="star" size={20} color="#d69440" /><Text kind="strong">{coach.rating}</Text></View>}
            </PersonRow>
            {!!coach.bio && <Text color="quiet" numberOfLines={2}>{coach.bio}</Text>}
            {coach.specialties.length > 0 && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{coach.specialties.map((s) => <Pill key={s} label={s} />)}</View>}
          </Card>
        ))}
        {data?.length === 0 && <Card><Empty icon="search-off" title="No coach found" /></Card>}
      </Section>
    </Screen>
  );
};

export default FindCoachScreen;
