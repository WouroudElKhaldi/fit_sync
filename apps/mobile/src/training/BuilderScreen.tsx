import DateTimePicker from '@react-native-community/datetimepicker';
import React, { useEffect, useState } from 'react';
import { Platform, TextInput, View } from 'react-native';
import { api } from '../lib/api';
import { useUser } from '../lib/auth';
import { day, time } from '../lib/format';
import type { LibraryExercise, Plan } from '../lib/types';
import type { Props } from '../navigation';
import { FONT, useTheme } from '../theme';
import { Button, Card, Empty, Field, IconButton, Loading, Problem, Screen, Section, Text } from '../ui';
import ExercisePicker from './ExercisePicker';

interface SetRow { reps: string; weight: string }
interface Row { key: string; exerciseId: string; name: string; sets: SetRow[]; restTimeSec: number; notes?: string }

let lastKey = 0;
const newKey = () => `row-${++lastKey}`;
const number = (text: string) => Number(text.replace(',', '.'));
const tomorrow = () => {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  date.setHours(17, 0, 0, 0);
  return date;
};

const NumberBox: React.FC<{ label: string; value: string; onChange: (value: string) => void }> = ({ label, value, onChange }) => {
  const { colors } = useTheme();
  return <TextInput accessibilityLabel={label} value={value} onChangeText={onChange} selectTextOnFocus keyboardType="decimal-pad" style={{ flex: 1, minWidth: 0, height: 48, borderRadius: 12, textAlign: 'center', backgroundColor: colors.raised, color: colors.text, fontFamily: FONT.bold, fontSize: 18 }} />;
};

const BuilderScreen: React.FC<Props<'Builder'>> = ({ navigation, route }) => {
  const user = useUser();
  const planId = route.params?.planId;
  const clientId = route.params?.clientId ?? user.id;
  const [loading, setLoading] = useState(!!planId);
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(tomorrow);
  const [picking, setPicking] = useState<'date' | 'time' | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [choosing, setChoosing] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    if (!planId) return;
    api<Plan>('GET', `/workouts/plans/${planId}`)
      .then((plan) => {
        setTitle(plan.title);
        if (plan.scheduledDate) setDate(new Date(plan.scheduledDate));
        setRows(plan.exercises.map((e) => ({ key: newKey(), exerciseId: e.exerciseId, name: e.exercise.name, restTimeSec: e.restTimeSec ?? 90, notes: e.notes ?? undefined, sets: e.sets.map((s) => ({ reps: String(s.expectedReps), weight: String(s.expectedWeight) })) })));
      })
      .catch((error: Error) => setProblem(error.message))
      .finally(() => setLoading(false));
  }, [planId]);

  const change = (key: string, sets: SetRow[]) => setRows(rows.map((r) => (r.key === key ? { ...r, sets } : r)));
  const add = (exercise: LibraryExercise) => {
    setRows([...rows, { key: newKey(), exerciseId: exercise.id, name: exercise.name, restTimeSec: 90, sets: Array.from({ length: 3 }, () => ({ reps: '10', weight: '20' })) }]);
    setChoosing(false);
  };
  const save = async () => {
    const sets = rows.flatMap((r) => r.sets);
    if (!title.trim()) return setProblem('Give the workout a name.');
    if (!rows.length) return setProblem('Add at least one exercise.');
    if (sets.some((s) => !Number.isInteger(number(s.reps)) || number(s.reps) < 1 || !(number(s.weight) >= 0))) return setProblem('Check the sets: repetitions are whole numbers from 1, and the weight cannot be empty.');
    setProblem(null);
    const exercises = rows.map((r, orderIndex) => ({ exerciseId: r.exerciseId, orderIndex, restTimeSec: r.restTimeSec, notes: r.notes, sets: r.sets.map((s, setIndex) => ({ setIndex, expectedReps: number(s.reps), expectedWeight: number(s.weight) })) }));
    const body = { title: title.trim(), scheduledDate: date.toISOString(), exercises };
    try {
      await (planId ? api('PATCH', `/workouts/plans/${planId}`, body) : api('POST', '/workouts/plans', { ...body, clientId }));
      navigation.goBack();
    } catch (error) {
      setProblem((error as Error).message);
    }
  };

  return (
    <Screen back photo="rack" title={planId ? 'Edit workout' : 'New workout'} footer={<View style={{ gap: 10 }}>{!!problem && <Text color="danger" accessibilityRole="alert">{problem}</Text>}<Button big label="Save workout" onPress={save} /></View>}>
      {loading ? <Loading /> : (
        <>
          <Field label="Name" placeholder="Lower body" value={title} onChangeText={setTitle} maxLength={120} />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button look="plain" icon="event" label={day(date)} onPress={() => setPicking('date')} style={{ flex: 1 }} />
            <Button look="plain" icon="schedule" label={time(date)} onPress={() => setPicking('time')} style={{ flex: 1 }} />
          </View>
          {picking && Platform.OS !== 'web' && (
            <DateTimePicker
              value={date}
              mode={picking}
              onChange={(event, next) => {
                if (Platform.OS === 'android') setPicking(null);
                if (event.type === 'set' && next) setDate(next);
              }}
            />
          )}
          <Section title="Exercises" action={rows.length ? { label: 'Add', onPress: () => setChoosing(true) } : undefined}>
            {!rows.length && <Card><Empty icon="fitness-center" title="No exercises yet" action={{ label: 'Choose an exercise', onPress: () => setChoosing(true) }} /></Card>}
            {rows.map((row) => (
              <Card key={row.key} style={{ gap: 8 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Text kind="strong" style={{ flex: 1 }}>{row.name}</Text>
                  <IconButton icon="delete-outline" label={`Remove ${row.name}`} onPress={() => setRows(rows.filter((r) => r.key !== row.key))} />
                </View>
                <View style={{ flexDirection: 'row', gap: 8 }}><Text kind="small" color="quiet" style={{ width: 26 }}>Set</Text><Text kind="small" color="quiet" style={{ flex: 1, textAlign: 'center' }}>Reps</Text><Text kind="small" color="quiet" style={{ flex: 1, textAlign: 'center' }}>Weight (kg)</Text><View style={{ width: 40 }} /></View>
                {row.sets.map((set, i) => (
                  <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Text kind="strong" style={{ width: 26 }}>{i + 1}</Text>
                    <NumberBox label={`Set ${i + 1}, repetitions`} value={set.reps} onChange={(reps) => change(row.key, row.sets.map((s, n) => (n === i ? { ...s, reps } : s)))} />
                    <NumberBox label={`Set ${i + 1}, weight in kilograms`} value={set.weight} onChange={(kg) => change(row.key, row.sets.map((s, n) => (n === i ? { ...s, weight: kg } : s)))} />
                    <IconButton size={40} icon="close" label={`Remove set ${i + 1}`} disabled={row.sets.length === 1} onPress={() => change(row.key, row.sets.filter((_, n) => n !== i))} />
                  </View>
                ))}
                <Button look="plain" icon="add" label="Add a set" onPress={() => change(row.key, [...row.sets, { ...row.sets[row.sets.length - 1] }])} />
              </Card>
            ))}
          </Section>
        </>
      )}
      <ExercisePicker open={choosing} onClose={() => setChoosing(false)} onPick={add} />
    </Screen>
  );
};

export default BuilderScreen;
