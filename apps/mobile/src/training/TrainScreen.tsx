import { nextWeight } from '@fitsync/shared-types';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useIsFocused } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { clock, secondsSince, setText, weight } from '../lib/format';
import { changeDraft, discardDraft, useOffline, type SetResult } from '../lib/offline';
import type { Plan, PlanExercise, TrainingSet } from '../lib/types';
import { usePlan } from '../lib/usePlans';
import Figure from '../library/Figure';
import { useLibrary } from '../library/useLibrary';
import type { Props } from '../navigation';
import { FONT, INK, ON_TONE, TONES, useTheme } from '../theme';
import { Button, Card, confirm, ConnectionNote, Field, Icon, IconButton, Loading, Problem, Screen, Text } from '../ui';
import Dial, { useSeconds, useTiming, type Timing } from './SetTimer';

const isDone = (set: TrainingSet) => set.status === 'COMPLETED' || set.status === 'MODIFIED';
const DEFAULT_REST = 90;
const AWAKE = 'training';

/** Big plus and minus: your hands are tired and the phone is on the floor. */
const Stepper: React.FC<{ label: string; value: number; onTone: boolean; onStep: (direction: 1 | -1) => void }> = ({ label, value, onTone, onStep }) => {
  const { colors } = useTheme();
  const front = onTone ? INK : colors.text;
  const round = onTone ? ON_TONE.raised : colors.raised;
  return (
    <View style={{ flex: 1, borderRadius: 30, padding: 8, backgroundColor: onTone ? ON_TONE.raised : colors.card }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton size={46} icon="remove" label={`${label}: less`} color={front} background={round} onPress={() => onStep(-1)} />
        <View style={{ alignItems: 'center' }}>
          <Text kind="figure" color={front} style={{ fontSize: 36, lineHeight: 38 }} accessibilityLabel={`${label}: ${value}`}>{value}</Text>
          <Text kind="small" color={onTone ? INK : 'quiet'} style={{ lineHeight: 16 }}>{label}</Text>
        </View>
        <IconButton size={46} icon="add" label={`${label}: more`} color={front} background={round} onPress={() => onStep(1)} />
      </View>
    </View>
  );
};

const TotalClock: React.FC<{ since: string; color: string }> = ({ since, color }) => {
  const seconds = useSeconds(since);
  return <Text kind="figure" color={color} style={{ fontSize: 26, lineHeight: 30, fontVariant: ['tabular-nums'] }} accessibilityLabel={`Training for ${Math.floor(seconds / 60)} minutes`}>{clock(seconds)}</Text>;
};

interface StageProps {
  timing: Timing;
  startedAt: string;
  /** One part for each set of the workout, true when it is done */
  sets: boolean[];
  lifted: number;
  exercise: PlanExercise;
  equipment?: string;
  number: number;
  move?: string | null;
  onBack: () => void;
  onInfo: () => void;
  /** What you change, and the big button */
  children: (onTone: boolean) => React.ReactNode;
}
/** The first page: one exercise, one set, one clock. Nothing else. */
const Stage: React.FC<StageProps> = ({ timing, startedAt, sets, lifted, exercise, equipment, number, move, onBack, onInfo, children }) => {
  const { colors } = useTheme();
  const { top } = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { seconds, reached, tone } = useTiming(timing);
  const front = tone ? INK : colors.text;
  const quiet = tone ? ON_TONE.quiet : colors.quiet;
  const focused = useIsFocused();
  const dial = Math.max(190, Math.min(width - 90, (height - top) * 0.37, 330));
  return (
    <View style={{ minHeight: height - 34, paddingTop: top + 4, paddingHorizontal: 18, paddingBottom: 20, gap: 12, justifyContent: 'space-between', backgroundColor: tone ? TONES[tone] : colors.background, borderBottomLeftRadius: 34, borderBottomRightRadius: 34, overflow: 'hidden' }}>
      {focused && <StatusBar style={tone || !colors.isDark ? 'dark' : 'light'} />}
      {tone && <LinearGradient pointerEvents="none" colors={['rgba(255,255,255,0.4)', 'rgba(255,255,255,0)']} style={{ position: 'absolute', left: 0, right: 0, top: 0, height: '55%' }} />}
      <View style={{ gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginHorizontal: -8 }}>
          <IconButton icon="arrow-back" label="Back" color={front} onPress={onBack} />
          <View style={{ flex: 1, flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', gap: 14 }}>
            <TotalClock since={startedAt} color={front} />
            <Text kind="small" color={quiet}>{sets.filter(Boolean).length} of {sets.length} sets · {weight(lifted)}</Text>
          </View>
          <IconButton icon="help-outline" label={`How to do ${exercise.exercise.name}`} color={front} onPress={onInfo} />
        </View>
        <View accessible accessibilityLabel={`${sets.filter(Boolean).length} of ${sets.length} sets done`} style={{ flexDirection: 'row', gap: sets.length > 24 ? 2 : 4 }}>
          {sets.map((done, i) => <View key={i} style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: done ? front : tone ? ON_TONE.line : colors.raised }} />)}
        </View>
      </View>
      <View>
        <Text kind="wall" color={front} accessibilityRole="header" numberOfLines={2} adjustsFontSizeToFit style={{ fontSize: 42, lineHeight: 42 }}>{exercise.exercise.name}</Text>
        <Text kind="strong" color={quiet} style={{ marginTop: 4 }}>Set {number} of {exercise.sets.length}{equipment ? ` · ${equipment}` : ''}</Text>
      </View>
      <View style={{ alignItems: 'center' }}><Dial {...timing} seconds={seconds} reached={reached} size={dial} move={move} equipment={exercise.exercise.equipment?.slug} /></View>
      <View style={{ gap: 12 }}>{children(!!tone)}</View>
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
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const { bottom } = useSafeAreaInsets();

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
    scroll.current?.scrollTo({ y: 0, animated: true });
  };
  const finish = () => {
    changeDraft(plan.id, () => ({ completedAt: new Date().toISOString(), clientNotes: notes.trim() || undefined, running: undefined, restingSince: undefined }));
    navigation.replace('Summary', { planId: plan.id });
  };

  const problem = draft?.problem && (
    <Card style={{ gap: 12 }}><Text color="danger">This workout cannot be saved: {draft.problem}</Text><Button look="plain" label="Throw it away" onPress={async () => { if (await confirm('Throw this workout away?', 'The sets on this phone are deleted.', 'Throw away')) { discardDraft(plan.id); navigation.popToTop(); } }} /></Card>
  );
  if (finishing || !open) {
    return (
      <Screen back tall athlete="press" tone="mint" title="Finish" note={plan.title} onStage={
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', borderRadius: 28, padding: 18, backgroundColor: INK }}>
          <View><TotalClock since={startedAt} color="#ffffff" /><Text kind="small" color="#ffffff">training</Text></View>
          <View><Text kind="figure" color="#ffffff" style={{ fontSize: 26, lineHeight: 30 }}>{done.length}/{all.length}</Text><Text kind="small" color="#ffffff">sets</Text></View>
          <View><Text kind="figure" color="#ffffff" style={{ fontSize: 26, lineHeight: 30 }}>{weight(lifted)}</Text><Text kind="small" color="#ffffff">lifted</Text></View>
        </View>
      } footer={
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {open && <Button big look="plain" label="Not yet" onPress={() => setFinishing(false)} />}
          <Button big label="Finish workout" icon="check" onPress={finish} style={{ flex: 1 }} />
        </View>
      }>
        {problem}
        <Field label="How was it? Your coach reads this." value={notes} onChangeText={setNotes} maxLength={1000} multiline style={{ minHeight: 110, textAlignVertical: 'top' }} />
      </Screen>
    );
  }

  const restGoal = all[all.indexOf(open) - 1]?.exercise.restTimeSec ?? DEFAULT_REST;
  const correcting = isDone(open.set);
  const timing: Timing = running ? { phase: 'running', since: running.since, goal: open.set.expectedSeconds } : draft?.restingSince && !correcting ? { phase: 'resting', since: draft.restingSince, goal: restGoal } : { phase: 'ready', goal: null };
  const current = library?.exercises.find((e) => e.id === open.exercise.exerciseId);
  const currentWeights = weightsOf(open.exercise);
  const [openReps, openKg] = [repsOf(open.set), kgOf(open.set)];

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: colors.background }}>
    <ScrollView ref={scroll} contentContainerStyle={{ paddingBottom: bottom + 60 }}>
      <Stage timing={timing} startedAt={startedAt} sets={all.map((x) => isDone(x.set))} lifted={lifted} exercise={open.exercise} equipment={open.exercise.equipment?.name ?? open.exercise.exercise.equipment?.name} number={open.number} move={current?.move ?? open.exercise.exercise.move} onBack={() => navigation.goBack()} onInfo={() => navigation.navigate('Exercise', { exerciseId: open.exercise.exerciseId })}>
        {(onTone) => (
          <>
            {open.set.expectedSeconds ? <Text kind="strong" color={onTone ? INK : 'quiet'} style={{ textAlign: 'center' }}>Plan: {setText(open.set.expectedReps, open.set.expectedWeight, open.set.expectedSeconds)}</Text> : null}
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {!open.set.expectedSeconds && <Stepper label="reps" value={openReps} onTone={onTone} onStep={(d) => edit(open.set.id, { reps: Math.max(0, Math.min(1000, openReps + d)) })} />}
              {(!open.set.expectedSeconds || currentWeights.length > 0) && <Stepper label="kg" value={openKg} onTone={onTone} onStep={(d) => edit(open.set.id, { kg: Math.min(1000, nextWeight(currentWeights, openKg, d)) })} />}
            </View>
            {correcting ? <Button big icon="check" label="Save the change" onPress={() => complete(open.set)} /> : running ? <Button big look="ink" icon="check" label="Set done" onPress={() => complete(open.set)} /> : <Button big look={onTone ? 'ink' : 'primary'} icon="play-arrow" label="Start set" onPress={start} />}
            {!correcting && !running && <Pressable accessibilityRole="button" hitSlop={8} onPress={() => complete(open.set)} style={{ alignSelf: 'center' }}><Text kind="small" color={onTone ? INK : 'primary'} style={{ fontFamily: FONT.bold }}>Already done, without the timer</Text></Pressable>}
          </>
        )}
      </Stage>
      <View style={{ padding: 18, gap: 16 }}>
      <Text kind="heading" accessibilityRole="header">{plan.title}</Text>
      {problem}
      {plan.exercises.map((exercise) => {
        const item = library?.exercises.find((e) => e.id === exercise.exerciseId);
        const equipment = exercise.equipment?.name ?? exercise.exercise.equipment?.name;
        return (
          <Card key={exercise.id} style={{ gap: 10 }}>
            <Pressable accessibilityRole="button" accessibilityLabel={`How to do ${exercise.exercise.name}`} onPress={() => navigation.navigate('Exercise', { exerciseId: exercise.exerciseId })} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ flex: 1 }}>
                <Text kind="heading">{exercise.exercise.name}</Text>
                {!!equipment && <Text kind="small" color="quiet">{equipment}</Text>}
              </View>
              {item?.move ? <View style={{ borderRadius: 14, backgroundColor: colors.raised }}><Figure still move={item.move} equipment={exercise.exercise.equipment?.slug} height={72} /></View> : <Icon name="info-outline" color={colors.faint} />}
            </Pressable>
            {!!exercise.notes && <Text kind="small" color="quiet">{exercise.notes}</Text>}
            {exercise.sets.map((set, i) => {
              const finished = isDone(set);
              const reps = repsOf(set);
              const kg = kgOf(set);
              const now = set.id === open.set.id;
              return (
                <Pressable key={set.id} accessibilityRole="button" disabled={!!running} accessibilityLabel={`Set ${i + 1}, ${setText(reps, kg, set.expectedSeconds)}${finished ? ', done' : ''}`} onPress={() => { setChosen(set.id); scroll.current?.scrollTo({ y: 0, animated: true }); }} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 50, paddingHorizontal: 14, borderRadius: 25, gap: 10, backgroundColor: colors.raised, borderWidth: 2, borderColor: now ? colors.primary : colors.raised }}>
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
      {!running && <Button look="plain" label={done.length ? 'Finish now' : 'Finish without training'} onPress={() => setFinishing(true)} />}
      </View>
    </ScrollView>
    <ConnectionNote above={bottom} />
    </KeyboardAvoidingView>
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
