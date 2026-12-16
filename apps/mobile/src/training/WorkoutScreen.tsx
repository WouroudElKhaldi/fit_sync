import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { api, mediaUrl } from '../lib/api';
import { useUser } from '../lib/auth';
import { clock, day, minutesBetween, setText, time, weight } from '../lib/format';
import { discardDraft, discardPlan } from '../lib/offline';
import type { TrainingSet } from '../lib/types';
import { usePlan } from '../lib/usePlans';
import Figure from '../library/Figure';
import type { Props } from '../navigation';
import { FONT, INK, onFloor, TONES, useTheme } from '../theme';
import { focusName, minutesOf, useCover } from './plans';
import { Button, Card, confirm, IconButton, Line, Loading, Problem, Screen, Section, Stars, Text } from '../ui';

/** Before training: the plan. After it: what was really lifted. */
const SetLine: React.FC<{ set: TrainingSet; number: number; finished: boolean }> = ({ set, number, finished }) => {
  const done = set.status === 'COMPLETED' || set.status === 'MODIFIED';
  const reps = finished ? (set.actualReps ?? set.expectedReps) : set.expectedReps;
  const kg = finished ? (set.actualWeight ?? set.expectedWeight) : set.expectedWeight;
  const skipped = finished && !done;
  return (
    <View style={{ gap: 10 }}>
      <Line />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text color="quiet">Set {number}{finished && set.durationSec && !set.expectedSeconds ? `, ${clock(set.durationSec)}` : ''}</Text>
        <Text color={skipped ? 'faint' : reps < set.expectedReps ? 'bronze' : 'text'} style={{ fontFamily: FONT.bold }}>{skipped ? 'Not done' : setText(reps, kg, set.expectedSeconds && (finished ? (set.durationSec ?? set.expectedSeconds) : set.expectedSeconds))}</Text>
      </View>
    </View>
  );
};

const WorkoutScreen: React.FC<Props<'Workout'>> = ({ navigation, route }) => {
  const { colors } = useTheme();
  const user = useUser();
  const { planId } = route.params;
  const { data: plan, error, reload, isLocal } = usePlan(planId);
  const [problem, setProblem] = useState<string | null>(null);
  const cover = useCover(plan);

  if (!plan) return <Screen back title="Workout">{error ? <Problem message={error} onRetry={reload} /> : <Loading />}</Screen>;
  const { session } = plan;
  const finished = !!session?.completedAt;
  const mayEdit = plan.createdById === user.id;
  const note = [plan.scheduledDate && `${day(plan.scheduledDate)}, ${time(plan.scheduledDate)}`, !mayEdit && plan.createdBy && `by ${plan.createdBy.fullName}`].filter(Boolean).join(' · ');

  const remove = async () => {
    if (!(await confirm(`Delete “${plan.title}”?`, finished ? 'Your results are deleted too.' : 'It disappears from your plan.', 'Delete'))) return;
    try {
      if (isLocal) discardPlan(planId);
      else await api('DELETE', `/workouts/plans/${planId}`);
      discardDraft(planId);
      navigation.goBack();
    } catch (e) {
      setProblem((e as Error).message);
    }
  };
  const actions = mayEdit && (
    <>
      {!session && !isLocal && <IconButton icon="edit" label="Edit" color={onFloor.text} onPress={() => navigation.navigate('Builder', { planId })} />}
      <IconButton icon="delete-outline" label="Delete" color={onFloor.text} onPress={() => void remove()} />
    </>
  );
  const start = plan.clientId === user.id && !finished && <Button big icon="play-arrow" label={session ? 'Continue training' : 'Start training'} onPress={() => navigation.navigate('Train', { planId })} />;

  return (
    <Screen back tall photo={cover.image ? { uri: mediaUrl(cover.image.url) } : undefined} art={cover.image ? undefined : cover.move ? <Figure onTone="light" move={cover.move} equipment={cover.equipment} height={300} /> : <View />} title={plan.title} note={note} actions={actions} footer={start} onStage={!finished && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>{[focusName(plan), `${plan.exercises.reduce((sum, e) => sum + e.sets.length, 0)} sets`, `about ${minutesOf(plan)} min`].map((fact, i) => <View key={fact} style={{ paddingHorizontal: 13, paddingVertical: 6, borderRadius: 18, backgroundColor: [TONES.lilac, TONES.mint, TONES.chalk][i] }}><Text kind="small" color={INK} style={{ fontFamily: FONT.bold }}>{fact}</Text></View>)}</View>}>
      <Problem message={problem} />
      {session?.completedAt && (
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Card tone="mint" style={{ flex: 1 }}><Text kind="figure" color={INK}>{weight(session.totalVolume)}</Text><Text kind="small" color={INK}>lifted</Text></Card>
          <Card tone="chalk" style={{ flex: 1 }}><Text kind="figure" color={INK}>{minutesBetween(session.startedAt, session.completedAt)}</Text><Text kind="small" color={INK}>minutes</Text></Card>
        </View>
      )}
      {session?.trainerFeedback && (
        <Section title="Your coach says">
          <Card tone="lilac" style={{ gap: 8 }}><Stars value={session.trainerRating ?? 0} color={INK} /><Text kind="heading" color={INK}>“{session.trainerFeedback}”</Text></Card>
        </Section>
      )}
      {!!plan.description && <Text color="quiet">{plan.description}</Text>}
      {plan.exercises.map((exercise) => (
        <Card key={exercise.id} style={{ gap: 10 }}>
          <Pressable accessibilityRole="button" accessibilityLabel={`How to do ${exercise.exercise.name}`} onPress={() => navigation.navigate('Exercise', { exerciseId: exercise.exerciseId })} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Text kind="heading">{exercise.exercise.name}</Text>
              <Text kind="small" color="quiet">{exercise.equipment?.name ?? exercise.exercise.equipment?.name ?? 'No equipment'}</Text>
            </View>
            {exercise.exercise.move && <View style={{ borderRadius: 18, paddingHorizontal: 4, backgroundColor: colors.raised }}><Figure still move={exercise.exercise.move} equipment={exercise.exercise.equipment?.slug} height={78} /></View>}
          </Pressable>
          {!!exercise.notes && <Text kind="small" color="quiet">{exercise.notes}</Text>}
          {exercise.sets.map((set, i) => <SetLine key={set.id} set={set} number={i + 1} finished={finished} />)}
        </Card>
      ))}
    </Screen>
  );
};

export default WorkoutScreen;
