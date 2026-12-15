import React, { useState } from 'react';
import { View } from 'react-native';
import { api } from '../lib/api';
import { useUser } from '../lib/auth';
import { count } from '../lib/format';
import type { CoachProfile, Person } from '../lib/types';
import { useApi } from '../lib/useApi';
import type { Props } from '../navigation';
import { Button, Card, confirm, Loading, Pill, Problem, Screen, Section, StarPicker, Text } from '../ui';
import { priceOf } from './FindCoachScreen';

const CoachScreen: React.FC<Props<'CoachProfile'>> = ({ navigation, route }) => {
  const user = useUser();
  const { userId } = route.params;
  const { data: coach, error, reload } = useApi<CoachProfile>(`/trainer-profiles/${userId}`);
  const me = useApi<{ trainer: Person | null }>(`/users/${user.id}`);
  const [asked, setAsked] = useState(false);
  const [rating, setRating] = useState(0);
  const [message, setMessage] = useState<{ text: string; good: boolean } | null>(null);

  if (!coach) return <Screen back title="Coach">{error ? <Problem message={error} onRetry={reload} /> : <Loading />}</Screen>;
  const mine = me.data?.trainer?.id === userId;
  const run = async (work: () => Promise<unknown>, done: string) => {
    setMessage(null);
    try {
      await work();
      setMessage({ text: done, good: true });
    } catch (problem) {
      setMessage({ text: (problem as Error).message, good: false });
    }
  };
  const ask = () => run(() => api('POST', '/messages/connections/request', { addresseeId: userId }).then(() => setAsked(true)), `${coach.user.fullName} has your request. You get a message when they answer.`);
  const rate = () => run(() => api('POST', `/trainer-profiles/${userId}/rate`, { rating }).then(reload), 'Thank you for rating.');
  const leave = async () => {
    if (!(await confirm(`Stop training with ${coach.user.fullName}?`, 'They no longer see your workouts. The plans you have stay.', 'Stop'))) return;
    await run(() => api('DELETE', `/users/${user.id}/trainer`).then(() => navigation.goBack()), '');
  };

  let footer = null;
  if (mine) footer = <Button big icon="forum" label="Write a message" onPress={() => navigation.navigate('Thread', { id: userId, name: coach.user.fullName })} />;
  else if (me.data && user.role === 'USER') footer = <Button big label={asked ? 'Request sent' : 'Train with this coach'} disabled={asked} onPress={ask} />;

  return (
    <Screen back tall photo="curls" title={coach.user.fullName} note={[coach.reviewCount ? `${coach.rating} of 5, ${count(coach.reviewCount, 'rating')}` : 'No ratings yet', priceOf(coach)].filter(Boolean).join(' · ')} footer={footer}>
      {message && !!message.text && <Text accessibilityRole="alert" color={message.good ? 'good' : 'danger'}>{message.text}</Text>}
      {!!coach.bio && <Text>{coach.bio}</Text>}
      {coach.specialties.length > 0 && <Section title="Good at"><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{coach.specialties.map((s) => <Pill key={s} label={s} />)}</View></Section>}
      {(!!coach.education || coach.certifications.length > 0) && <Section title="Education"><Card style={{ gap: 6 }}>{[coach.education, ...coach.certifications].filter(Boolean).map((line) => <Text key={line}>{line}</Text>)}</Card></Section>}
      {mine && (
        <>
          <Section title="Rate your coach"><Card style={{ gap: 12 }}><StarPicker value={rating} onChange={setRating} /><Button look="plain" label="Send rating" disabled={!rating} onPress={rate} /></Card></Section>
          <Button look="danger" label="Stop training together" onPress={leave} />
        </>
      )}
    </Screen>
  );
};

export default CoachScreen;
