import React, { useState } from 'react';
import { View } from 'react-native';
import { api } from '../lib/api';
import { day, dayInText, time, weight } from '../lib/format';
import type { PersonalRecord } from '../lib/types';
import { useApi } from '../lib/useApi';
import type { Props } from '../navigation';
import { onFloor } from '../theme';
import { Button, Card, Choice, confirm, Empty, IconButton, Line, Loading, Problem, Screen, Section, Text } from '../ui';
import Analysis from '../training/Analysis';

interface Progress {
  client: { id: string; fullName: string; bio: string | null };
  biometricsTimeline: { loggedAt: string; weight: number; bodyFat: number | null }[];
  trainingSessions: { planId: string; title: string; completedAt: string; totalVolume: number }[];
  futureWorkouts: { planId: string; title: string; scheduledDate: string | null }[];
}

const Row: React.FC<{ title: string; note: string; value?: string; first: boolean }> = ({ title, note, value, first }) => (
  <View style={{ gap: 12 }}>
    {!first && <Line />}
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
      <View style={{ flex: 1 }}><Text kind="strong">{title}</Text><Text kind="small" color="quiet">{note}</Text></View>
      {value && <Text kind="strong">{value}</Text>}
    </View>
  </View>
);

const ClientScreen: React.FC<Props<'Client'>> = ({ navigation, route }) => {
  const { clientId } = route.params;
  const { data, error, reload, refreshing, refresh } = useApi<Progress>(`/trainers/clients/${clientId}/progress`);
  const records = useApi<PersonalRecord[]>(`/biometrics/${clientId}/prs`);
  const [tab, setTab] = useState('overview');
  const [problem, setProblem] = useState<string | null>(null);

  if (!data) return <Screen back title="Client">{error ? <Problem message={error} onRetry={reload} /> : <Loading />}</Screen>;
  const { client, biometricsTimeline: body, trainingSessions, futureWorkouts } = data;
  const latest = body[body.length - 1];
  const stop = async () => {
    if (!(await confirm(`Stop coaching ${client.fullName}?`, 'You no longer see their workouts. They can ask you again later.', 'End coaching'))) return;
    try {
      await api('DELETE', `/users/${clientId}/trainer`);
      navigation.goBack();
    } catch (e) {
      setProblem((e as Error).message);
    }
  };

  return (
    <Screen back photo="deadlift" title={client.fullName} refresh={{ refreshing, refresh }} actions={<IconButton icon="forum" label="Write a message" color={onFloor.text} onPress={() => navigation.navigate('Thread', { id: clientId, name: client.fullName })} />} footer={<Button big icon="add" label="Plan a workout" onPress={() => navigation.navigate('Builder', { clientId })} />}>
      <Problem message={problem} />
      {!!client.bio && <Text color="quiet">{client.bio}</Text>}
      <Choice options={[{ value: 'overview', label: 'Overview' }, { value: 'analysis', label: 'Analysis' }]} value={tab} onChange={setTab} />
      {tab === 'analysis' ? <Analysis userId={clientId} /> : (
        <>
      {latest && (
        <Card style={{ flexDirection: 'row', justifyContent: 'space-around' }}>
          <View style={{ alignItems: 'center' }}><Text kind="figure">{latest.weight}</Text><Text kind="small" color="quiet">kg, {dayInText(latest.loggedAt)}</Text></View>
          {latest.bodyFat !== null && <View style={{ alignItems: 'center' }}><Text kind="figure">{latest.bodyFat}</Text><Text kind="small" color="quiet">% body fat</Text></View>}
        </Card>
      )}
      <Section title="Coming up">
        <Card style={{ gap: 12 }}>
          {futureWorkouts.slice(0, 5).map((w, i) => <Row key={w.planId} first={!i} title={w.title} note={w.scheduledDate ? `${day(w.scheduledDate)}, ${time(w.scheduledDate)}` : 'No date'} />)}
          {!futureWorkouts.length && <Empty icon="event-note" title="Nothing planned" />}
        </Card>
      </Section>
      {trainingSessions.length > 0 && <Section title="Last workouts"><Card style={{ gap: 12 }}>{trainingSessions.slice(-5).reverse().map((s, i) => <Row key={s.planId} first={!i} title={s.title} note={day(s.completedAt)} value={weight(s.totalVolume)} />)}</Card></Section>}
      {records.data && records.data.length > 0 && <Section title="Personal records"><Card style={{ gap: 12 }}>{records.data.map((r, i) => <Row key={r.id} first={!i} title={r.exercise.name} note={day(r.achievedAt)} value={`${r.weight} kg${r.reps ? ` × ${r.reps}` : ''}`} />)}</Card></Section>}
        </>
      )}
      <Button look="danger" label="End coaching" onPress={stop} />
    </Screen>
  );
};

export default ClientScreen;
