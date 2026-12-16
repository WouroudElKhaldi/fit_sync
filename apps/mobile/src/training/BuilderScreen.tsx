import { startWeight, variantsOf, type Library, type LibraryItem } from '@fitsync/shared-types';
import DateTimePicker from '@react-native-community/datetimepicker';
import React, { useEffect, useState } from 'react';
import { Platform, TextInput, View } from 'react-native';
import { api } from '../lib/api';
import { useUser } from '../lib/auth';
import { day, time } from '../lib/format';
import { addPlan } from '../lib/offline';
import { newId } from '../lib/store';
import type { Plan } from '../lib/types';
import { equipmentOf, Chip, Thumb } from '../library/parts';
import Sheet from '../library/Sheet';
import { useLibrary } from '../library/useLibrary';
import type { Props } from '../navigation';
import { FONT, useTheme } from '../theme';
import { Button, Card, Empty, Field, IconButton, Loading, Problem, Screen, Section, Text } from '../ui';
import ExercisePicker from './ExercisePicker';

interface SetRow { reps: string; weight: string; seconds: string }
interface Row { key: string; exerciseId: string; name: string; equipmentId: string | null; timed: boolean; sets: SetRow[]; rest: string; notes?: string }

let lastKey = 0;
const newKey = () => `row-${++lastKey}`;
const number = (text: string) => Number(text.replace(',', '.'));
/** The day you were looking at, else tomorrow. At five, or an hour from now when that is already over. */
const startOn = (day?: string) => {
  const date = day ? new Date(day) : new Date();
  if (!day) date.setDate(date.getDate() + 1);
  date.setHours(17, 0, 0, 0);
  if (date.getTime() < Date.now()) date.setHours(Math.min(23, new Date().getHours() + 1));
  return date;
};

const NumberBox: React.FC<{ label: string; value: string; onChange: (value: string) => void }> = ({ label, value, onChange }) => {
  const { colors } = useTheme();
  return <TextInput accessibilityLabel={label} value={value} onChangeText={onChange} selectTextOnFocus keyboardType="decimal-pad" style={{ flex: 1, minWidth: 0, height: 48, borderRadius: 12, textAlign: 'center', backgroundColor: colors.raised, color: colors.text, fontFamily: FONT.bold, fontSize: 18 }} />;
};

/** The same exercise with other equipment changes the exercise. Anything else is only for this workout. */
const EquipmentSheet: React.FC<{ library: Library; row: Row; item: LibraryItem; onClose: () => void; onChange: (row: Row) => void }> = ({ library, row, item, onClose, onChange }) => {
  const variants = variantsOf(library, item);
  const known = new Set(variants.map((v) => v.equipmentId));
  const choose = (next: Row) => {
    // 60 kg on a barbell says nothing about dumbbells.
    const gear = library.equipment.find((e) => e.id === (next.equipmentId ?? library.exercises.find((x) => x.id === next.exerciseId)?.equipmentId));
    onChange({ ...next, sets: next.sets.map((s) => ({ ...s, weight: String(startWeight(gear?.weights ?? [])) })) });
    onClose();
  };
  return (
    <Sheet open title="With what?" onClose={onClose}>
      <Section title="This exercise with"><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{variants.map((v) => <Chip key={v.id} on={!row.equipmentId && v.id === item.id} label={equipmentOf(library, v)?.name ?? 'No equipment'} onPress={() => choose({ ...row, exerciseId: v.id, name: v.name, equipmentId: null })} />)}</View></Section>
      <Section title="Something else"><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{library.equipment.filter((e) => !known.has(e.id)).map((e) => <Chip key={e.id} on={row.equipmentId === e.id} label={e.name} onPress={() => choose({ ...row, equipmentId: e.id })} />)}</View></Section>
    </Sheet>
  );
};

const BuilderScreen: React.FC<Props<'Builder'>> = ({ navigation, route }) => {
  const user = useUser();
  const planId = route.params?.planId;
  const clientId = route.params?.clientId ?? user.id;
  const [loading, setLoading] = useState(!!planId);
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(() => startOn(route.params?.date));
  const [picking, setPicking] = useState<'date' | 'time' | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [choosing, setChoosing] = useState(false);
  const [equipping, setEquipping] = useState<string | null>(null);
  const { library } = useLibrary();
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    if (!planId) return;
    api<Plan>('GET', `/workouts/plans/${planId}`)
      .then((plan) => {
        setTitle(plan.title);
        if (plan.scheduledDate) setDate(new Date(plan.scheduledDate));
        setRows(plan.exercises.map((e) => ({ key: newKey(), exerciseId: e.exerciseId, name: e.exercise.name, equipmentId: e.equipmentId, timed: e.sets.some((s) => s.expectedSeconds), rest: String(e.restTimeSec ?? 90), notes: e.notes ?? undefined, sets: e.sets.map((s) => ({ reps: String(s.expectedReps), weight: String(s.expectedWeight), seconds: String(s.expectedSeconds ?? 30) })) })));
      })
      .catch((error: Error) => setProblem(error.message))
      .finally(() => setLoading(false));
  }, [planId]);

  const replace = (next: Row) => setRows((before) => before.map((r) => (r.key === next.key ? next : r)));
  const changeSet = (row: Row, index: number, next: Partial<SetRow>) => replace({ ...row, sets: row.sets.map((s, i) => (i === index ? { ...s, ...next } : s)) });
  const add = (exercise: LibraryItem, from: Library) => {
    const first = { reps: '10', weight: String(startWeight(equipmentOf(from, exercise)?.weights ?? [])), seconds: '30' };
    const timed = exercise.measure === 'TIME';
    setRows([...rows, { key: newKey(), exerciseId: exercise.id, name: exercise.name, equipmentId: null, timed, rest: timed ? '30' : '90', sets: Array.from({ length: 3 }, () => ({ ...first })) }]);
    setChoosing(false);
  };
  const save = async () => {
    const sets = rows.flatMap((r) => r.sets);
    if (!title.trim()) return setProblem('Give the workout a name.');
    if (!rows.length) return setProblem('Add at least one exercise.');
    if (rows.some((r) => !Number.isInteger(number(r.rest)) || number(r.rest) < 0 || number(r.rest) > 3600)) return setProblem('Check the rest: seconds, at most 3600.');
    if (rows.some((r) => r.timed && r.sets.some((s) => !Number.isInteger(number(s.seconds)) || number(s.seconds) < 1))) return setProblem('Check the sets: the time is in whole seconds.');
    if (sets.some((s) => !Number.isInteger(number(s.reps)) || number(s.reps) < 1 || !(number(s.weight) >= 0))) return setProblem('Check the sets: repetitions are whole numbers from 1, and the weight cannot be empty.');
    setProblem(null);
    const exercises = rows.map((r, orderIndex) => ({ exerciseId: r.exerciseId, orderIndex, equipmentId: r.equipmentId, restTimeSec: number(r.rest), notes: r.notes, sets: r.sets.map((s, setIndex) => ({ setIndex, expectedReps: r.timed ? 1 : number(s.reps), expectedWeight: number(s.weight), expectedSeconds: r.timed ? number(s.seconds) : null })) }));
    if (!planId && clientId === user.id) {
      // Your own plan: kept on the phone first, so this also works without internet.
      const id = newId();
      const own = exercises.map((e) => ({ ...e, sets: e.sets.map((s) => ({ id: newId(), ...s })) }));
      const plan: Plan = {
        id, title: title.trim(), description: null, scheduledDate: date.toISOString(), createdById: user.id, clientId, session: null,
        exercises: own.map((e, i) => {
          const item = library?.exercises.find((x) => x.id === e.exerciseId);
          const equipment = (item && library && equipmentOf(library, item)) ?? null;
          return { ...e, id: newId(), notes: e.notes ?? null, equipment: library?.equipment.find((x) => x.id === e.equipmentId) ?? null, exercise: { name: rows[i].name, move: item?.move, image: item?.image, equipment }, sets: e.sets.map((s) => ({ ...s, actualReps: null, actualWeight: null, durationSec: null, restSec: null, status: 'PENDING' as const })) };
        }),
      };
      addPlan({ id, clientId, title: plan.title, scheduledDate: plan.scheduledDate, exercises: own }, plan);
      return navigation.goBack();
    }
    const body = { title: title.trim(), scheduledDate: date.toISOString(), exercises };
    try {
      await (planId ? api('PATCH', `/workouts/plans/${planId}`, body) : api('POST', '/workouts/plans', { ...body, clientId }));
      navigation.goBack();
    } catch (error) {
      setProblem((error as Error).message);
    }
  };

  const itemOf = (row: Row) => library?.exercises.find((e) => e.id === row.exerciseId);
  const gearOf = (row: Row) => library?.equipment.find((e) => e.id === (row.equipmentId ?? itemOf(row)?.equipmentId));
  const weighed = (row: Row) => (gearOf(row)?.weights.length ?? 1) > 0;
  const equipped = rows.find((r) => r.key === equipping);

  return (
    <Screen back athlete="swing" tone="chalk" title={planId ? 'Edit' : 'Build'} footer={<View style={{ gap: 10 }}>{!!problem && <Text color="danger" accessibilityRole="alert">{problem}</Text>}<Button big label="Save workout" onPress={save} /></View>}>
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
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  {library && itemOf(row) && <Thumb library={library} item={itemOf(row)!} size={64} />}
                  <Text kind="strong" style={{ flex: 1 }}>{row.name}</Text>
                  <IconButton icon="delete-outline" label={`Remove ${row.name}`} onPress={() => setRows(rows.filter((r) => r.key !== row.key))} />
                </View>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  <Chip icon="expand-more" label={gearOf(row)?.name ?? 'No equipment'} onPress={() => setEquipping(row.key)} />
                  <Chip icon="swap-horiz" label={row.timed ? 'By time' : 'By reps'} onPress={() => replace({ ...row, timed: !row.timed })} />
                </View>
                <View style={{ flexDirection: 'row', gap: 8 }}><Text kind="small" color="quiet" style={{ width: 26 }}>Set</Text><Text kind="small" color="quiet" style={{ flex: 1, textAlign: 'center' }}>{row.timed ? 'Seconds' : 'Reps'}</Text>{weighed(row) && <Text kind="small" color="quiet" style={{ flex: 1, textAlign: 'center' }}>Weight (kg)</Text>}<View style={{ width: 40 }} /></View>
                {row.sets.map((set, i) => (
                  <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Text kind="strong" style={{ width: 26 }}>{i + 1}</Text>
                    {row.timed ? <NumberBox label={`Set ${i + 1}, seconds`} value={set.seconds} onChange={(seconds) => changeSet(row, i, { seconds })} /> : <NumberBox label={`Set ${i + 1}, repetitions`} value={set.reps} onChange={(reps) => changeSet(row, i, { reps })} />}
                    {weighed(row) && <NumberBox label={`Set ${i + 1}, weight in kilograms`} value={set.weight} onChange={(kg) => changeSet(row, i, { weight: kg })} />}
                    <IconButton size={40} icon="close" label={`Remove set ${i + 1}`} disabled={row.sets.length === 1} onPress={() => replace({ ...row, sets: row.sets.filter((_, n) => n !== i) })} />
                  </View>
                ))}
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Button look="plain" icon="add" label="Add set" onPress={() => replace({ ...row, sets: [...row.sets, { ...row.sets[row.sets.length - 1] }] })} style={{ flex: 1 }} />
                  <Text kind="small" color="quiet">Rest, sec</Text>
                  <View style={{ width: 74, flexDirection: 'row' }}><NumberBox label={`${row.name}, rest in seconds`} value={row.rest} onChange={(rest) => replace({ ...row, rest })} /></View>
                </View>
              </Card>
            ))}
          </Section>
        </>
      )}
      {library && equipped && itemOf(equipped) && <EquipmentSheet library={library} row={equipped} item={itemOf(equipped)!} onClose={() => setEquipping(null)} onChange={replace} />}
      <ExercisePicker open={choosing} onClose={() => setChoosing(false)} onPick={add} />
    </Screen>
  );
};

export default BuilderScreen;
