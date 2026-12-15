import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { api, ApiError } from '../lib/api';
import { clock, count } from '../lib/format';
import type { Plan, TrainingSet } from '../lib/types';
import type { Props } from '../navigation';
import { FONT, useTheme } from '../theme';
import { Button, Card, Field, Icon, IconButton, Loading, Problem, Screen, Text } from '../ui';

const isDone = (set: TrainingSet) => set.status === 'COMPLETED' || set.status === 'MODIFIED';
const DEFAULT_REST = 90;

/** Big plus and minus: your hands are tired and the phone is on the floor. */
const Stepper: React.FC<{ label: string; value: number; step: number; max: number; onChange: (value: number) => void }> = ({ label, value, step, max, onChange }) => {
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1, alignItems: 'center', gap: 4 }}>
      <Text kind="small" color="quiet">{label}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', alignSelf: 'stretch' }}>
        <IconButton icon="remove" label={`${label}: less`} background={colors.raised} onPress={() => onChange(Math.max(0, value - step))} />
        <Text kind="figure" style={{ fontSize: 36, lineHeight: 42 }} accessibilityLabel={`${label}: ${value}`}>{value}</Text>
        <IconButton icon="add" label={`${label}: more`} background={colors.raised} onPress={() => onChange(Math.min(max, value + step))} />
      </View>
    </View>
  );
};

/** Counts from a saved moment, so it stays right when the phone was locked. */
const Rest: React.FC<{ until: number; onEnd: () => void }> = ({ until, onEnd }) => {
  const { colors } = useTheme();
  const [left, setLeft] = useState(() => Math.ceil((until - Date.now()) / 1000));
  useEffect(() => {
    const timer = setInterval(() => {
      const seconds = Math.ceil((until - Date.now()) / 1000);
      setLeft(seconds);
      if (seconds <= 0) onEnd();
    }, 250);
    return () => clearInterval(timer);
  }, [until, onEnd]);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <Icon name="timer" size={30} color={colors.bronze} />
      <View style={{ flex: 1 }}>
        <Text kind="small" color="quiet">Rest</Text>
        <Text kind="figure" color="bronze" style={{ fontSize: 40, lineHeight: 42 }}>{clock(Math.max(left, 0))}</Text>
      </View>
      <Button look="plain" label="Skip" onPress={onEnd} />
    </View>
  );
};

const TrainScreen: React.FC<Props<'Train'>> = ({ navigation, route }) => {
  const { planId } = route.params;
  const { colors } = useTheme();
  const [plan, setPlan] = useState<Plan | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [openSet, setOpenSet] = useState<string | null>(null);
  const [restUntil, setRestUntil] = useState<number | null>(null);
  const [finishing, setFinishing] = useState(false);
  const [notes, setNotes] = useState('');
  const started = useRef(false);

  const begin = useCallback(async () => {
    setProblem(null);
    try {
      await api('POST', '/workouts/sessions/start', { workoutPlanId: planId }).catch((error: ApiError) => {
        if (error.status !== 409) throw error; // Already started before: go on with it.
      });
      const loaded = await api<Plan>('GET', `/workouts/plans/${planId}`);
      setPlan(loaded);
      setOpenSet(loaded.exercises.flatMap((e) => e.sets).find((s) => !isDone(s))?.id ?? null);
    } catch (error) {
      setProblem((error as Error).message);
    }
  }, [planId]);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void begin();
  }, [begin]);
  const endRest = useCallback(() => setRestUntil(null), []);

  if (!plan) return <Screen back title="Training">{problem ? <Problem message={problem} onRetry={begin} /> : <Loading />}</Screen>;
  const sets = plan.exercises.flatMap((e) => e.sets);
  const done = sets.filter(isDone).length;

  const change = (id: string, next: Partial<TrainingSet>) =>
    setPlan((before) => before && { ...before, exercises: before.exercises.map((e) => ({ ...e, sets: e.sets.map((s) => (s.id === id ? { ...s, ...next } : s)) })) });

  const complete = async (set: TrainingSet, rest: number | null) => {
    const actualReps = set.actualReps ?? set.expectedReps;
    const actualWeight = set.actualWeight ?? set.expectedWeight;
    const asPlanned = actualReps === set.expectedReps && actualWeight === set.expectedWeight;
    const result = { actualReps, actualWeight, status: asPlanned ? ('COMPLETED' as const) : ('MODIFIED' as const) };
    const after = sets.slice(sets.findIndex((s) => s.id === set.id) + 1);
    const following = after.find((s) => !isDone(s)) ?? sets.find((s) => s.id !== set.id && !isDone(s));
    setProblem(null);
    change(set.id, result);
    try {
      await api('PATCH', `/workouts/sessions/set/${set.id}`, result);
    } catch (error) {
      change(set.id, set); // Not saved, so it must not look saved.
      setProblem((error as Error).message);
      return;
    }
    setOpenSet(following?.id ?? null);
    if (following) setRestUntil(Date.now() + (rest ?? DEFAULT_REST) * 1000);
    else setFinishing(true);
  };
  const finish = async () => {
    setProblem(null);
    try {
      const { id } = await api<{ id: string }>('POST', `/workouts/sessions/${plan.session!.id}/complete`, { clientNotes: notes.trim() || undefined });
      navigation.replace('Summary', { sessionId: id });
    } catch (error) {
      setProblem((error as Error).message);
    }
  };

  let footer = <Button look="plain" label={done ? 'Finish workout' : 'Finish without training'} onPress={() => setFinishing(true)} />;
  if (restUntil) footer = <Rest until={restUntil} onEnd={endRest} />;
  if (finishing) {
    footer = (
      <View style={{ gap: 10 }}>
        <Field label="How was it? Your coach reads this." value={notes} onChangeText={setNotes} maxLength={1000} multiline />
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button look="plain" label="Not yet" onPress={() => setFinishing(false)} />
          <Button label="Finish" icon="check" onPress={finish} style={{ flex: 1 }} />
        </View>
      </View>
    );
  }

  return (
    <Screen back photo="deadlift" title={plan.title} note={`${done} of ${count(sets.length, 'set')} done`} footer={footer}>
      <Problem message={problem} />
      {plan.exercises.map((exercise) => (
        <Card key={exercise.id} style={{ gap: 10 }}>
          <Text kind="heading">{exercise.exercise.name}</Text>
          {!!exercise.notes && <Text kind="small" color="quiet">{exercise.notes}</Text>}
          {exercise.sets.map((set, i) => {
            const finished = isDone(set);
            const reps = set.actualReps ?? set.expectedReps;
            const kg = set.actualWeight ?? set.expectedWeight;
            if (set.id === openSet) {
              return (
                <View key={set.id} style={{ gap: 14, borderRadius: 16, borderWidth: 2, borderColor: colors.primary, padding: 14 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text kind="strong">Set {i + 1}</Text>
                    <Text kind="small" color="quiet">Plan: {set.expectedReps} × {set.expectedWeight} kg</Text>
                  </View>
                  <View style={{ flexDirection: 'row', gap: 18 }}>
                    <Stepper label="Reps" value={reps} step={1} max={1000} onChange={(actualReps) => change(set.id, { actualReps })} />
                    <Stepper label="Weight (kg)" value={kg} step={2.5} max={1000} onChange={(actualWeight) => change(set.id, { actualWeight })} />
                  </View>
                  <Button big icon="check" label="Set done" onPress={() => complete(set, exercise.restTimeSec)} />
                </View>
              );
            }
            return (
              <Pressable key={set.id} accessibilityRole="button" accessibilityLabel={`Set ${i + 1}, ${reps} times ${kg} kilograms${finished ? ', done' : ''}`} onPress={() => setOpenSet(set.id)} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 48, paddingHorizontal: 14, borderRadius: 14, gap: 10, backgroundColor: colors.raised }}>
                <Icon name={finished ? 'check-circle' : 'radio-button-unchecked'} color={finished ? colors.good : colors.faint} />
                <Text style={{ flex: 1 }}>Set {i + 1}</Text>
                <Text style={{ fontFamily: FONT.bold }} color={finished ? 'text' : 'quiet'}>{reps} × {kg} kg</Text>
              </Pressable>
            );
          })}
        </Card>
      ))}
    </Screen>
  );
};

export default TrainScreen;
