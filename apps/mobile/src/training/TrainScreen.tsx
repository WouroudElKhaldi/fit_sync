import { nextWeight } from '@fitsync/shared-types';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import React, { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { clock, secondsSince, setText, weight } from '../lib/format';
import { changeDraft, discardDraft, useOffline, type SetResult } from '../lib/offline';
import type { Plan, PlanExercise, TrainingSet } from '../lib/types';
import { usePlan } from '../lib/usePlans';
import Figure from '../library/Figure';
import { useLibrary } from '../library/useLibrary';
import type { Props } from '../navigation';
import { FONT, useTheme } from '../theme';
import { Button, Card, confirm, Field, Icon, IconButton, Loading, Problem, Screen, Text } from '../ui';
import SetTimer, { TotalClock } from './SetTimer';

const isDone = (set: TrainingSet) => set.status === 'COMPLETED' || set.status === 'MODIFIED';
const DEFAULT_REST = 90;
const AWAKE = 'training';

/** Big plus and minus: your hands are tired and the phone is on the floor. */
const Stepper: React.FC<{ label: string; value: number; onStep: (direction: 1 | -1) => void }> = ({ label, value, onStep }) => {
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1, alignItems: 'center', gap: 4 }}>
      <Text kind="small" color="quiet">{label}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', alignSelf: 'stretch' }}>
        <IconButton icon="remove" label={`${label}: less`} background={colors.raised} onPress={() => onStep(-1)} />
        <Text kind="figure" style={{ fontSize: 34, lineHeight: 42 }} accessibilityLabel={`${label}: ${value}`}>{value}</Text>
        <IconButton icon="add" label={`${label}: more`} background={colors.raised} onPress={() => onStep(1)} />
      </View>
    </View>
  );
};

const Training: React.FC<{ plan: Plan; navigation: Props<'Train'>['navigation'] }> = ({ plan, navigation }) => {
  const { colors } = useTheme();
  const { library } = useLibrary();
  const draft = useOffline().drafts[plan.id];
  const [chosen, setChosen] = useState<string | null>(null);
  const [edits, setEdits] = useState<Record<string, { reps?: number; kg?: number }>>({});
  const [finishing, setFinishing] = useState(false);
  const [notes, setNotes] = useState('');

  useEffect(() => {
    void activateKeepAwakeAsync(AWAKE).catch(() => undefined);
    return () => void deactivateKeepAwake(AWAKE).catch(() => undefined);
  }, []);

  const all = plan.exercises.flatMap((exercise) => exercise.sets.map((set, i) => ({ set, exercise, number: i + 1 })));
  const running = draft?.running;
  const open = all.find((x) => x.set.id === (running?.setId ?? chosen)) ?? all.find((x) => !isDone(x.set));
  const done = all.filter((x) => isDone(x.set));
  const startedAt = draft?.startedAt ?? plan.session!.startedAt;
  const lifted = done.reduce((sum, { set }) => sum + (set.expectedSeconds ? 0 : (set.actualReps ?? 0) * (set.actualWeight ?? 0)), 0);

  const repsOf = (set: TrainingSet) => edits[set.id]?.reps ?? set.actualReps ?? set.expectedReps;
  const kgOf = (set: TrainingSet) => edits[set.id]?.kg ?? set.actualWeight ?? set.expectedWeight;
  const edit = (id: string, next: { reps?: number; kg?: number }) => setEdits((before) => ({ ...before, [id]: { ...before[id], ...next } }));
  const weightsOf = (exercise: PlanExercise) => {
    const id = exercise.equipmentId ?? library?.exercises.find((e) => e.id === exercise.exerciseId)?.equipmentId;
    return library?.equipment.find((e) => e.id === id)?.weights ?? [];
  };

  const start = () => {
    if (!open) return;
    const now = new Date().toISOString();
    changeDraft(plan.id, (d) => ({ running: { setId: open.set.id, since: now, restSec: d.restingSince ? secondsSince(d.restingSince) : null }, restingSince: undefined }));
  };
  /** With the stopwatch, or by hand for a set you forgot to time. */
  const complete = (set: TrainingSet) => {
    const reps = repsOf(set);
    const kg = kgOf(set);
    const timed = running?.setId === set.id ? running : undefined;
    const durationSec = timed ? Math.max(1, secondsSince(timed.since)) : set.durationSec;
    const held = !set.expectedSeconds || !durationSec || durationSec >= set.expectedSeconds;
    const result: SetResult = {
      status: reps === set.expectedReps && kg === set.expectedWeight && held ? 'COMPLETED' : 'MODIFIED',
      actualReps: reps,
      actualWeight: kg,
      durationSec,
      restSec: timed ? timed.restSec : set.restSec,
      doneAt: new Date().toISOString(),
    };
    const correction = isDone(set);
    const last = all.every((x) => x.set.id === set.id || isDone(x.set));
    changeDraft(plan.id, (d) => ({
      sets: { ...d.sets, [set.id]: result },
      ...(!correction && { running: undefined, restingSince: last ? undefined : result.doneAt }),
    }));
    setChosen(null);
    if (last && !correction) setFinishing(true);
  };
  const finish = () => {
    changeDraft(plan.id, () => ({ completedAt: new Date().toISOString(), clientNotes: notes.trim() || undefined, running: undefined, restingSince: undefined }));
    navigation.replace('Summary', { planId: plan.id });
  };

  let footer: React.ReactNode;
  if (finishing || !open) {
    footer = (
      <View style={{ gap: 10 }}>
        <Field label="How was it? Your coach reads this." value={notes} onChangeText={setNotes} maxLength={1000} multiline />
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {open && <Button look="plain" label="Not yet" onPress={() => setFinishing(false)} />}
          <Button big label="Finish workout" icon="check" onPress={finish} style={{ flex: 1 }} />
        </View>
      </View>
    );
  } else if (isDone(open.set)) {
    footer = <Button big icon="check" label="Save the change" onPress={() => complete(open.set)} />;
  } else {
    const label = `${open.exercise.exercise.name}, set ${open.number} of ${open.exercise.sets.length}`;
    const restGoal = all[all.indexOf(open) - 1]?.exercise.restTimeSec ?? DEFAULT_REST;
    footer = running
      ? <SetTimer phase="running" since={running.since} goal={open.set.expectedSeconds} label={label} onStart={start} onDone={() => complete(open.set)} />
      : <SetTimer phase={draft?.restingSince ? 'resting' : 'ready'} since={draft?.restingSince} goal={draft?.restingSince ? restGoal : null} label={label} onStart={start} onDone={() => undefined} />;
  }

  return (
    <Screen back photo="deadlift" title={plan.title} footer={footer}>
      {draft?.problem && <Card style={{ gap: 12 }}><Text color="danger">This workout cannot be saved: {draft.problem}</Text><Button look="plain" label="Throw it away" onPress={async () => { if (await confirm('Throw this workout away?', 'The sets on this phone are deleted.', 'Throw away')) { discardDraft(plan.id); navigation.popToTop(); } }} /></Card>}
      <Card style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <View><TotalClock since={startedAt} /><Text kind="small" color="quiet">training</Text></View>
        <View><Text kind="figure" style={{ fontSize: 34, lineHeight: 38 }}>{done.length}/{all.length}</Text><Text kind="small" color="quiet">sets</Text></View>
        <View><Text kind="figure" style={{ fontSize: 34, lineHeight: 38 }}>{weight(lifted)}</Text><Text kind="small" color="quiet">lifted</Text></View>
      </Card>
      {plan.exercises.map((exercise) => {
        const item = library?.exercises.find((e) => e.id === exercise.exerciseId);
        const equipment = exercise.equipment?.name ?? exercise.exercise.equipment?.name;
        const weights = weightsOf(exercise);
        const active = open?.exercise.id === exercise.id;
        return (
          <Card key={exercise.id} style={{ gap: 10 }}>
            <Pressable accessibilityRole="button" accessibilityLabel={`How to do ${exercise.exercise.name}`} onPress={() => navigation.navigate('Exercise', { exerciseId: exercise.exerciseId })} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ flex: 1 }}>
                <Text kind="heading">{exercise.exercise.name}</Text>
                {!!equipment && <Text kind="small" color="quiet">{equipment}</Text>}
              </View>
              {item?.move ? <View style={{ borderRadius: 14, backgroundColor: colors.raised }}><Figure still={!active} move={item.move} equipment={exercise.exercise.equipment?.slug} height={72} /></View> : <Icon name="info-outline" color={colors.faint} />}
            </Pressable>
            {!!exercise.notes && <Text kind="small" color="quiet">{exercise.notes}</Text>}
            {exercise.sets.map((set, i) => {
              const finished = isDone(set);
              const reps = repsOf(set);
              const kg = kgOf(set);
              if (set.id === open?.set.id) {
                return (
                  <View key={set.id} style={{ gap: 14, borderRadius: 16, borderWidth: 2, borderColor: colors.primary, padding: 14 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      <Text kind="strong">Set {i + 1}</Text>
                      <Text kind="small" color="quiet">Plan: {setText(set.expectedReps, set.expectedWeight, set.expectedSeconds)}</Text>
                    </View>
                    <View style={{ flexDirection: 'row', gap: 18 }}>
                      {!set.expectedSeconds && <Stepper label="Reps" value={reps} onStep={(d) => edit(set.id, { reps: Math.max(0, Math.min(1000, reps + d)) })} />}
                      {(!set.expectedSeconds || weights.length > 0) && <Stepper label="Weight (kg)" value={kg} onStep={(d) => edit(set.id, { kg: Math.min(1000, nextWeight(weights, kg, d)) })} />}
                    </View>
                    {!finished && !running && <Pressable accessibilityRole="button" hitSlop={8} onPress={() => complete(set)} style={{ alignSelf: 'center' }}><Text kind="small" color="primary" style={{ fontFamily: FONT.bold }}>Already done, without the timer</Text></Pressable>}
                  </View>
                );
              }
              return (
                <Pressable key={set.id} accessibilityRole="button" disabled={!!running} accessibilityLabel={`Set ${i + 1}, ${setText(reps, kg, set.expectedSeconds)}${finished ? ', done' : ''}`} onPress={() => { setFinishing(false); setChosen(set.id); }} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 48, paddingHorizontal: 14, borderRadius: 14, gap: 10, backgroundColor: colors.raised }}>
                  <Icon name={finished ? 'check-circle' : 'radio-button-unchecked'} color={finished ? colors.good : colors.faint} />
                  <Text style={{ flex: 1 }}>Set {i + 1}</Text>
                  {finished && !!set.durationSec && !set.expectedSeconds && <Text kind="small" color="quiet">{clock(set.durationSec)}</Text>}
                  <Text style={{ fontFamily: FONT.bold }} color={finished ? 'text' : 'quiet'}>{setText(reps, kg, set.expectedSeconds && (finished ? (set.durationSec ?? set.expectedSeconds) : set.expectedSeconds))}</Text>
                </Pressable>
              );
            })}
          </Card>
        );
      })}
      {!finishing && open && !running && <Button look="plain" label={done.length ? 'Finish now' : 'Finish without training'} onPress={() => setFinishing(true)} />}
    </Screen>
  );
};

const TrainScreen: React.FC<Props<'Train'>> = ({ navigation, route }) => {
  const { planId } = route.params;
  const { data: plan, error, reload } = usePlan(planId);
  const draft = useOffline().drafts[planId];
  const ready = !!plan && (!!draft || !!plan.session);

  useEffect(() => {
    if (!plan || draft) return;
    if (plan.session?.completedAt) return navigation.replace('Workout', { planId });
    changeDraft(planId, () => ({}), { planId, title: plan.title, startedAt: plan.session?.startedAt ?? new Date().toISOString(), sets: {}, revision: 0, sent: 0 });
  }, [plan, draft, planId, navigation]);

  if (!plan || !ready) return <Screen back title="Training">{error ? <Problem message={error} onRetry={reload} /> : <Loading />}</Screen>;
  return <Training plan={plan} navigation={navigation} />;
};

export default TrainScreen;
