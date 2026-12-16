import { useNavigation, useRoute } from '@react-navigation/native';
import React, { useState } from 'react';
import { View } from 'react-native';
import { day, startOfDay } from '../lib/format';
import type { Plan } from '../lib/types';
import { usePlans } from '../lib/usePlans';
import { INK } from '../theme';
import { Button, Card, Choice, Empty, IconButton, Loading, Problem, Screen, Text } from '../ui';
import { byDate, PlanRow } from './plans';
import Week from './Week';

const PAGE = 15;
const labelOf = (plan?: Plan) => plan && (plan.scheduledDate ? day(plan.scheduledDate) : 'No date');

const PlanScreen: React.FC = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const { data, error, reload, refreshing, refresh } = usePlans();
  const [show, setShow] = useState('next');
  const [limit, setLimit] = useState(PAGE);

  const today = startOfDay(new Date());
  const isNext = (p: Plan) => !p.session?.completedAt && (!p.scheduledDate || startOfDay(p.scheduledDate) >= today);
  const plans = (data ?? []).filter((p) => isNext(p) === (show === 'next')).sort(byDate);
  if (show === 'past') plans.reverse();

  return (
    <Screen athlete="hammer" tone="peach" title="Plan" back={route.name === 'MyPlan'} refresh={{ refreshing, refresh }} actions={<IconButton icon="add" label="Plan a workout" color="#ffffff" background={INK} onPress={() => navigation.navigate('Builder')} />}>
      {data && <Week plans={data} />}
      <Choice
        options={[{ value: 'next', label: 'Coming up' }, { value: 'past', label: 'Past' }]}
        value={show}
        onChange={(value) => {
          setShow(value);
          setLimit(PAGE);
        }}
      />
      <Problem message={error} onRetry={reload} />
      {!data && !error && <Loading />}
      {data && !plans.length && <Card><Empty icon="event-note" title={show === 'next' ? 'Nothing planned' : 'Nothing here yet'} note={show === 'next' ? 'Plan your own workout, or ask a coach for one.' : 'Finished workouts appear here.'} /></Card>}
      <View style={{ gap: 10 }}>
        {plans.slice(0, limit).map((plan, i) => {
          const label = labelOf(plan);
          const first = labelOf(plans[i - 1]) !== label;
          return (
            <View key={plan.id} style={{ gap: 8, marginTop: first && i ? 10 : 0 }}>
              {first && <Text kind="strong" accessibilityRole="header">{label}</Text>}
              <PlanRow plan={plan} />
            </View>
          );
        })}
        {plans.length > limit && <Button look="plain" label="Show more" onPress={() => setLimit(limit + PAGE)} />}
      </View>
    </Screen>
  );
};

export default PlanScreen;
