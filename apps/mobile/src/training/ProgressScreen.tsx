import React, { useState } from 'react';
import { View } from 'react-native';
import { api } from '../lib/api';
import { useUser } from '../lib/auth';
import { day, perWeek } from '../lib/format';
import type { Analytics, LibraryExercise, Measurement, PersonalRecord } from '../lib/types';
import { useApi } from '../lib/useApi';
import { Button, Card, Empty, Field, Line, Loading, Problem, Screen, Section, Text } from '../ui';
import { BarbellChart } from '../ui/Barbell';
import ExercisePicker from './ExercisePicker';

const number = (text: string) => Number(text.replace(',', '.'));

const ProgressScreen: React.FC = () => {
  const { id } = useUser();
  const analytics = useApi<Analytics>(`/workouts/plans/analytics/${id}`);
  const body = useApi<Measurement[]>(`/biometrics/${id}/history`);
  const records = useApi<PersonalRecord[]>(`/biometrics/${id}/prs`);
  const [form, setForm] = useState<'weight' | 'record' | null>(null);
  const [kg, setKg] = useState('');
  const [reps, setReps] = useState('1');
  const [exercise, setExercise] = useState<LibraryExercise | null>(null);
  const [choosing, setChoosing] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const open = (next: typeof form) => {
    setForm(next);
    setKg('');
    setReps('1');
    setExercise(null);
    setProblem(null);
  };
  const save = async () => {
    if (!(number(kg) > 0)) return setProblem('Enter a weight in kilograms.');
    if (form === 'record' && !exercise) return setProblem('Choose the exercise first.');
    try {
      if (form === 'weight') await api('POST', `/biometrics/${id}`, { weight: number(kg) });
      else await api('POST', `/biometrics/${id}/prs/${exercise!.id}`, { weight: number(kg), reps: Math.max(1, Math.round(number(reps)) || 1) });
      open(null);
      await Promise.all([body.reload(), records.reload()]);
    } catch (error) {
      setProblem((error as Error).message);
    }
  };
  const buttons = (
    <>
      {!!problem && <Text color="danger" accessibilityRole="alert">{problem}</Text>}
      <View style={{ flexDirection: 'row', gap: 10 }}><Button look="plain" label="Cancel" onPress={() => open(null)} /><Button label="Save" onPress={save} style={{ flex: 1 }} /></View>
    </>
  );

  const refresh = () => void Promise.all([analytics.refresh(), body.refresh(), records.refresh()]);
  const error = analytics.error ?? body.error ?? records.error;
  const ready = analytics.data && body.data && records.data;
  const latest = body.data?.[body.data.length - 1];
  const first = body.data?.[0];
  const change = latest && first ? Math.round((latest.weight - first.weight) * 10) / 10 : 0;

  return (
    <Screen photo="rack" title="Progress" refresh={{ refreshing: analytics.refreshing, refresh }}>
      <Problem message={error} onRetry={refresh} />
      {!ready && !error && <Loading />}
      {ready && (
        <>
          <Section title="Weight lifted">
            <Card>{analytics.data!.volumeData.length ? <BarbellChart weeks={perWeek(analytics.data!.volumeData)} /> : <Empty icon="fitness-center" title="Nothing lifted yet" note="Finish a workout and the bar gets its first plates." />}</Card>
          </Section>
          <Section title="Body weight" action={form ? undefined : { label: 'Add', onPress: () => open('weight') }}>
            {form === 'weight' && <Card style={{ gap: 12 }}><Field label="Weight today (kg)" value={kg} onChangeText={setKg} keyboardType="decimal-pad" autoFocus />{buttons}</Card>}
            <Card>
              {latest && first ? (
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' }}>
                  <View><Text kind="figure">{latest.weight}<Text kind="strong"> kg</Text></Text><Text kind="small" color="quiet">{day(latest.loggedAt)}</Text></View>
                  {first.id !== latest.id && <View style={{ alignItems: 'flex-end' }}><Text kind="strong">{change > 0 ? '+' : ''}{change} kg</Text><Text kind="small" color="quiet">since {day(first.loggedAt)}</Text></View>}
                </View>
              ) : <Empty icon="monitor-weight" title="No measurements yet" />}
            </Card>
          </Section>
          <Section title="Personal records" action={form ? undefined : { label: 'Add', onPress: () => open('record') }}>
            {form === 'record' && (
              <Card style={{ gap: 12 }}>
                <Button look="plain" icon="fitness-center" label={exercise?.name ?? 'Choose an exercise'} onPress={() => setChoosing(true)} />
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <View style={{ flex: 1 }}><Field label="Weight (kg)" value={kg} onChangeText={setKg} keyboardType="decimal-pad" /></View>
                  <View style={{ flex: 1 }}><Field label="Reps" value={reps} onChangeText={setReps} keyboardType="number-pad" /></View>
                </View>
                {buttons}
              </Card>
            )}
            <Card style={{ gap: 12 }}>
              {records.data!.map((record, i) => (
                <View key={record.id} style={{ gap: 12 }}>
                  {i > 0 && <Line />}
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                    <View style={{ flex: 1 }}><Text kind="strong">{record.exercise.name}</Text><Text kind="small" color="quiet">{day(record.achievedAt)}{record.reps ? `, ${record.reps} reps` : ''}</Text></View>
                    <Text kind="figure" color="bronze" style={{ fontSize: 34, lineHeight: 38 }}>{record.weight}<Text kind="small" color="bronze"> kg</Text></Text>
                  </View>
                </View>
              ))}
              {!records.data!.length && <Empty icon="emoji-events" title="No records yet" note="Add the heaviest you ever lifted." />}
            </Card>
          </Section>
        </>
      )}
      <ExercisePicker open={choosing} onClose={() => setChoosing(false)} onPick={(next) => { setExercise(next); setChoosing(false); }} />
    </Screen>
  );
};

export default ProgressScreen;
