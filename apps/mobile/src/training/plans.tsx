import { useNavigation } from '@react-navigation/native';
import React from 'react';
import { View } from 'react-native';
import { count, startOfDay, time } from '../lib/format';
import type { Plan } from '../lib/types';
import { Card, Icon, Pill, Text } from '../ui';

export type PlanState = 'done' | 'started' | 'missed' | 'planned';
export const stateOf = (plan: Plan): PlanState => {
  if (plan.session) return plan.session.completedAt ? 'done' : 'started';
  return plan.scheduledDate && startOfDay(plan.scheduledDate) < startOfDay(new Date()) ? 'missed' : 'planned';
};
export const byDate = (a: Plan, b: Plan) => ((a.scheduledDate ?? '') < (b.scheduledDate ?? '') ? -1 : 1);

const LABEL = { done: 'Done', started: 'Not finished', missed: 'Missed' } as const;

export const PlanRow: React.FC<{ plan: Plan; when?: string }> = ({ plan, when }) => {
  const navigation = useNavigation();
  const state = stateOf(plan);
  return (
    <Card onPress={() => navigation.navigate('Workout', { planId: plan.id })} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 }}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text kind="strong" numberOfLines={1}>{plan.title}</Text>
        <Text kind="small" color="quiet">{[when, plan.scheduledDate && time(plan.scheduledDate), count(plan.exercises.length, 'exercise')].filter(Boolean).join(' · ')}</Text>
      </View>
      {state === 'planned' ? <Icon name="chevron-right" /> : <Pill label={LABEL[state]} tone={state === 'done' ? 'good' : 'wait'} />}
    </Card>
  );
};
