import { coverOf, FOCUS } from '@fitsync/shared-types';
import { useNavigation } from '@react-navigation/native';
import React from 'react';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, View } from 'react-native';
import { count, startOfDay, time } from '../lib/format';
import type { Plan } from '../lib/types';
import { mediaUrl } from '../lib/api';
import Figure from '../library/Figure';
import { useLibrary } from '../library/useLibrary';
import { INK, TONES } from '../theme';
import { Card, Icon, Pill, Text } from '../ui';
import { FILL, Shine } from '../ui/glass';
import { photoOf } from '../ui/media';

export type PlanState = 'done' | 'started' | 'missed' | 'planned';
export const stateOf = (plan: Plan): PlanState => {
  if (plan.session) return plan.session.completedAt ? 'done' : 'started';
  return plan.scheduledDate && startOfDay(plan.scheduledDate) < startOfDay(new Date()) ? 'missed' : 'planned';
};
/** The day a plan belongs to: when it was trained, else when it is planned. */
export const dayOfPlan = (plan: Plan) => {
  const at = plan.session?.completedAt ?? plan.scheduledDate;
  return at ? startOfDay(at) : null;
};
export const byDate = (a: Plan, b: Plan) => ((a.scheduledDate ?? '') < (b.scheduledDate ?? '') ? -1 : 1);
export const focusName = (plan: Plan) => FOCUS[photoOf(plan) as keyof typeof FOCUS];
/** About two and a half minutes for a set with its rest. */
export const minutesOf = (plan: Plan) => Math.max(5, Math.round((plan.exercises.reduce((sum, e) => sum + e.sets.length, 0) * 2.5) / 5) * 5);

/** The picture of a plan always shows one of its own exercises. */
export const useCover = (plan: Plan | null | undefined) => {
  const { library } = useLibrary();
  return coverOf((plan?.exercises ?? []).map((e) => {
    const item = library?.exercises.find((x) => x.id === e.exerciseId);
    return { name: e.exercise.name, image: e.exercise.image ?? item?.image, move: e.exercise.move ?? item?.move, equipment: e.exercise.equipment?.slug };
  }));
};
/** Fills its parent: the photo of an exercise, else its moving figure, else only colour. */
export const PlanCover: React.FC<{ plan: Plan; figure: number; large?: boolean }> = ({ plan, figure, large }) => {
  const cover = useCover(plan);
  return (
    <View pointerEvents="none" style={[FILL, { overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }]}>
      <LinearGradient start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} colors={[TONES.lilac, '#a48ff0']} style={FILL} />
      {cover.image ? <Image source={{ uri: mediaUrl(large ? cover.image.url : cover.image.small) }} contentFit="cover" transition={200} accessible={false} style={FILL} /> : cover.move ? <Figure still onTone move={cover.move} equipment={cover.equipment} height={figure} /> : <Icon name="fitness-center" size={figure * 0.4} color={INK} />}
    </View>
  );
};

const LABEL = { done: 'Done', started: 'Not finished', missed: 'Missed' } as const;

export const PlanRow: React.FC<{ plan: Plan; when?: string }> = ({ plan, when }) => {
  const navigation = useNavigation();
  const state = stateOf(plan);
  return (
    <Card onPress={() => navigation.navigate('Workout', { planId: plan.id })} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 10, paddingRight: 16 }}>
      <View style={{ width: 76, height: 84, borderRadius: 16, overflow: 'hidden' }}><PlanCover plan={plan} figure={78} /></View>
      <View style={{ flex: 1, gap: 3 }}>
        <Text kind="heading" numberOfLines={1}>{plan.title}</Text>
        <Text kind="small" color="quiet" numberOfLines={2}>{[when, plan.scheduledDate && time(plan.scheduledDate), count(plan.exercises.length, 'exercise')].filter(Boolean).join(' · ')}</Text>
        {state !== 'planned' && <View style={{ marginTop: 2 }}><Pill label={LABEL[state]} tone={state === 'done' ? 'good' : 'wait'} /></View>}
      </View>
      <Icon name="chevron-right" />
    </Card>
  );
};

/** A tall photo card, for a row you swipe through. */
export const PlanPoster: React.FC<{ plan: Plan; when: string }> = ({ plan, when }) => {
  const navigation = useNavigation();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${plan.title}, ${when}`} onPress={() => navigation.navigate('Workout', { planId: plan.id })} style={({ pressed }) => ({ width: 206, height: 262, borderRadius: 26, overflow: 'hidden', padding: 14, justifyContent: 'space-between', transform: [{ scale: pressed ? 0.97 : 1 }] })}>
      <PlanCover large plan={plan} figure={190} />
      <LinearGradient pointerEvents="none" colors={['rgba(21,20,23,0.15)', 'rgba(21,20,23,0)', 'rgba(21,20,23,0.94)']} locations={[0, 0.35, 1]} style={FILL} />
      <Shine run={1} delay={700} />
      <View style={{ alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 5, borderRadius: 16, backgroundColor: TONES.chalk }}><Text kind="small" color={INK} style={{ fontFamily: 'Archivo_700Bold' }}>{when}</Text></View>
      <View>
        <Text kind="wall" color="#ffffff" numberOfLines={2} style={{ fontSize: 32, lineHeight: 32 }}>{plan.title}</Text>
        <Text kind="small" color="#e6e2ee">{focusName(plan)} · about {minutesOf(plan)} min</Text>
      </View>
    </Pressable>
  );
};
