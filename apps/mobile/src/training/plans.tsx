import { FOCUS } from '@fitsync/shared-types';
import { useNavigation } from '@react-navigation/native';
import React from 'react';
import { Image, Pressable, View } from 'react-native';
import { count, startOfDay, time } from '../lib/format';
import type { Plan } from '../lib/types';
import { INK, TONES } from '../theme';
import { Card, Icon, PhotoFill, Pill, Text } from '../ui';
import { PHOTOS, photoOf } from '../ui/media';

export type PlanState = 'done' | 'started' | 'missed' | 'planned';
export const stateOf = (plan: Plan): PlanState => {
  if (plan.session) return plan.session.completedAt ? 'done' : 'started';
  return plan.scheduledDate && startOfDay(plan.scheduledDate) < startOfDay(new Date()) ? 'missed' : 'planned';
};
export const byDate = (a: Plan, b: Plan) => ((a.scheduledDate ?? '') < (b.scheduledDate ?? '') ? -1 : 1);
export const focusName = (plan: Plan) => FOCUS[photoOf(plan) as keyof typeof FOCUS];
/** About two and a half minutes for a set with its rest. */
export const minutesOf = (plan: Plan) => Math.max(5, Math.round((plan.exercises.reduce((sum, e) => sum + e.sets.length, 0) * 2.5) / 5) * 5);

const LABEL = { done: 'Done', started: 'Not finished', missed: 'Missed' } as const;

export const PlanRow: React.FC<{ plan: Plan; when?: string }> = ({ plan, when }) => {
  const navigation = useNavigation();
  const state = stateOf(plan);
  return (
    <Card onPress={() => navigation.navigate('Workout', { planId: plan.id })} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 10, paddingRight: 16 }}>
      <Image source={PHOTOS[photoOf(plan)]} resizeMode="cover" style={{ width: 72, height: 84, borderRadius: 16 }} />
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
      <PhotoFill still photo={photoOf(plan)} shade={['rgba(21,20,23,0.2)', 'rgba(21,20,23,0)', 'rgba(21,20,23,0.92)']} />
      <View style={{ alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 5, borderRadius: 16, backgroundColor: TONES.chalk }}><Text kind="small" color={INK} style={{ fontFamily: 'Archivo_700Bold' }}>{when}</Text></View>
      <View>
        <Text kind="wall" color="#ffffff" numberOfLines={2} style={{ fontSize: 32, lineHeight: 32 }}>{plan.title}</Text>
        <Text kind="small" color="#e6e2ee">{focusName(plan)} · about {minutesOf(plan)} min</Text>
      </View>
    </Pressable>
  );
};
