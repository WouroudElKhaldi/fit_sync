import React from 'react';
import { View } from 'react-native';
import { minutesBetween, weight } from '../lib/format';
import type { TrainingSet } from '../lib/types';
import { useApi } from '../lib/useApi';
import type { Props } from '../navigation';
import { INK, LILAC } from '../theme';
import { Button, Card, Loading, Problem, Screen, Text } from '../ui';

interface Finished { startedAt: string; completedAt: string; totalVolume: number; workoutPlan: { title: string }; loggedSets: TrainingSet[] }

const SummaryScreen: React.FC<Props<'Summary'>> = ({ navigation, route }) => {
  const { data, error, reload } = useApi<Finished>(`/workouts/sessions/${route.params.sessionId}`);
  const home = <Button big label="Back home" onPress={() => navigation.popToTop()} />;
  if (!data) return <Screen title="Done" footer={home}>{error ? <Problem message={error} onRetry={reload} /> : <Loading />}</Screen>;
  const done = data.loggedSets.filter((s) => s.status === 'COMPLETED' || s.status === 'MODIFIED').length;
  return (
    <Screen tall photo="squat" title={done ? 'Strong work' : 'Workout closed'} note={data.workoutPlan.title} footer={home}>
      <Card style={{ backgroundColor: LILAC, borderWidth: 0, alignItems: 'center', paddingVertical: 28 }}>
        <Text kind="figure" color={INK} style={{ fontSize: 84, lineHeight: 88 }}>{weight(data.totalVolume)}</Text>
        <Text color={INK}>lifted today</Text>
      </Card>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Card style={{ flex: 1, alignItems: 'center' }}><Text kind="figure">{done}/{data.loggedSets.length}</Text><Text kind="small" color="quiet">sets done</Text></Card>
        <Card style={{ flex: 1, alignItems: 'center' }}><Text kind="figure">{minutesBetween(data.startedAt, data.completedAt)}</Text><Text kind="small" color="quiet">minutes</Text></Card>
      </View>
      <Text color="quiet" style={{ textAlign: 'center' }}>If you have a coach, this is already with them.</Text>
    </Screen>
  );
};

export default SummaryScreen;
