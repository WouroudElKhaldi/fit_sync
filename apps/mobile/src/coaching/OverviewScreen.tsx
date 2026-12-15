import { useNavigation } from '@react-navigation/native';
import React from 'react';
import { View } from 'react-native';
import HeaderActions from '../account/HeaderActions';
import { useUser } from '../lib/auth';
import { day, dayInText, perWeek, startOfDay, time } from '../lib/format';
import type { PendingConnection, Plan } from '../lib/types';
import { useApi } from '../lib/useApi';
import { INK, LILAC } from '../theme';
import { Card, Empty, Loading, PersonRow, Problem, Screen, Section, Text } from '../ui';
import { BarbellChart } from '../ui/Barbell';
import type { ReviewSession } from './ReviewScreen';

const OverviewScreen: React.FC = () => {
  const user = useUser();
  const navigation = useNavigation();
  const sessions = useApi<ReviewSession[]>(`/workouts/sessions/trainer/${user.id}`);
  const plans = useApi<Plan[]>(`/workouts/plans/trainer/${user.id}`);
  const requests = useApi<PendingConnection[]>(`/messages/connections/pending/${user.id}`);

  const finished = (sessions.data ?? []).filter((s) => s.completedAt);
  const waiting = finished.filter((s) => s.trainerRating === null || !s.trainerFeedback);
  const next = (plans.data ?? [])
    .filter((p) => p.scheduledDate && !p.session?.completedAt && p.clientId !== user.id && startOfDay(p.scheduledDate) >= startOfDay(new Date()))
    .sort((a, b) => (a.scheduledDate! < b.scheduledDate! ? -1 : 1))
    .slice(0, 4);
  const refresh = () => void Promise.all([sessions.refresh(), plans.refresh(), requests.refresh()]);
  const error = sessions.error ?? plans.error;

  return (
    <Screen tall photo="curls" title={`Hi, ${user.fullName.split(' ')[0]}`} note={new Date().toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' })} actions={<HeaderActions />} refresh={{ refreshing: sessions.refreshing, refresh }}>
      <Problem message={error} onRetry={refresh} />
      {!sessions.data && !error && <Loading />}
      {requests.data && requests.data.length > 0 && <Card onPress={() => navigation.navigate('People')} style={{ backgroundColor: LILAC, borderWidth: 0 }}><Text kind="strong" color={INK}>{requests.data.length === 1 ? `${requests.data[0].requester.fullName} wants to train with you` : `${requests.data.length} people want to train with you`}</Text></Card>}
      {sessions.data && (
        <Section title={waiting.length ? `To review (${waiting.length})` : 'To review'}>
          <Card style={{ paddingVertical: 10 }}>
            {waiting.slice(0, 4).map((s) => <PersonRow key={s.id} name={s.workoutPlan.client.fullName} note={`${s.workoutPlan.title}, ${dayInText(s.completedAt!)}${s.clientNotes ? `: “${s.clientNotes}”` : ''}`} onPress={() => navigation.navigate('Review', { sessionId: s.id })} />)}
            {!waiting.length && <Empty icon="task-alt" title="All caught up" note="Finished workouts wait for you here." />}
          </Card>
        </Section>
      )}
      {next.length > 0 && (
        <Section title="Next on the floor">
          <Card style={{ paddingVertical: 10 }}>
            {next.map((p) => <PersonRow key={p.id} name={p.client?.fullName ?? p.title} note={`${p.title}, ${day(p.scheduledDate!)} at ${time(p.scheduledDate!)}`} onPress={() => navigation.navigate('Workout', { planId: p.id })} />)}
          </Card>
        </Section>
      )}
      {finished.length > 0 && <Section title="Lifted by your clients"><Card><BarbellChart weeks={perWeek(finished.map((s) => ({ date: s.completedAt!, volume: s.totalVolume })))} /><View /></Card></Section>}
    </Screen>
  );
};

export default OverviewScreen;
