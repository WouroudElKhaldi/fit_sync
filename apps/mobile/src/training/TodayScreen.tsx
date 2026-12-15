import { useNavigation } from '@react-navigation/native';
import React from 'react';
import { View } from 'react-native';
import HeaderActions from '../account/HeaderActions';
import { useUser } from '../lib/auth';
import { count, day, dayInText, sameDay, startOfDay, time } from '../lib/format';
import type { Analytics, PersonalRecord, Plan } from '../lib/types';
import { useApi } from '../lib/useApi';
import { FONT, INK, LILAC } from '../theme';
import { Button, Card, Empty, Loading, Problem, Screen, Section, Stars, Text } from '../ui';
import { GoalBar } from '../ui/Barbell';
import { byDate, PlanRow, stateOf } from './plans';

/** What to do now. One workout is big, everything else is below it. */
const TodayScreen: React.FC = () => {
  const user = useUser();
  const navigation = useNavigation();
  const plans = useApi<Plan[]>(`/workouts/plans/client/${user.id}`);
  const analytics = useApi<Analytics>(`/workouts/plans/analytics/${user.id}`);
  const records = useApi<PersonalRecord[]>(`/biometrics/${user.id}/prs`);

  const today = startOfDay(new Date());
  const all = [...(plans.data ?? [])].sort(byDate);
  const open = all.filter((p) => stateOf(p) !== 'done');
  const now = open.find((p) => p.session) ?? open.find((p) => p.scheduledDate && startOfDay(p.scheduledDate) === today);
  const next = open.filter((p) => p !== now && p.scheduledDate && startOfDay(p.scheduledDate) > today).slice(0, 3);
  const doneToday = all.some((p) => p.session?.completedAt && sameDay(p.session.completedAt, new Date()));
  const answered = [...all].reverse().find((p) => p.session?.trainerFeedback);
  const summary = analytics.data?.summary;
  const record = records.data?.[0];
  const refresh = () => void Promise.all([plans.refresh(), analytics.refresh(), records.refresh()]);
  const restNote = next[0] ? `Next one: ${next[0].title}, ${dayInText(next[0].scheduledDate!)}.` : 'Nothing is planned yet.';

  return (
    <Screen tall photo="curls" title={`Hi, ${user.fullName.split(' ')[0]}`} note={new Date().toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' })} actions={<HeaderActions />} refresh={{ refreshing: plans.refreshing, refresh }}>
      <Problem message={plans.error} onRetry={plans.reload} />
      {!plans.data && !plans.error && <Loading />}
      {plans.data && now && (
        <Card style={{ backgroundColor: LILAC, borderWidth: 0, gap: 14 }}>
          <View>
            <Text kind="small" color={INK} style={{ fontFamily: FONT.bold }}>{now.session ? 'You already started' : `Today at ${time(now.scheduledDate!)}`}</Text>
            <Text kind="wall" color={INK} style={{ marginTop: 6 }}>{now.title}</Text>
            <Text color={INK}>{now.exercises.map((e) => e.exercise.name).join(', ')}</Text>
          </View>
          <Button big look="ink" icon="play-arrow" label={now.session ? 'Continue' : 'Start training'} onPress={() => navigation.navigate('Train', { planId: now.id })} />
        </Card>
      )}
      {plans.data && !now && (
        <Card>
          <Empty icon={doneToday ? 'emoji-events' : 'self-improvement'} title={doneToday ? 'Done for today' : 'Rest day'} note={doneToday ? 'Good work. Eat, drink, sleep.' : restNote} action={next.length ? undefined : { label: 'Plan a workout', onPress: () => navigation.navigate('Builder') }} />
        </Card>
      )}

      {summary && (
        <Section title="This week">
          <Card style={{ gap: 12 }}>
            <GoalBar done={summary.totalSessionsThisWeek} goal={summary.weeklyGoalDays} />
            <Text color="quiet">{summary.totalSessionsThisWeek >= summary.weeklyGoalDays ? `Goal reached: ${count(summary.totalSessionsThisWeek, 'workout')}.` : `${summary.totalSessionsThisWeek} of ${count(summary.weeklyGoalDays, 'workout')} done.`}</Text>
          </Card>
        </Section>
      )}
      {next.length > 0 && (
        <Section title="Coming up" action={{ label: 'See all', onPress: () => navigation.navigate('MyPlan') }}>
          {next.map((plan) => <PlanRow key={plan.id} plan={plan} when={day(plan.scheduledDate!)} />)}
        </Section>
      )}
      {answered?.session && (
        <Section title="Your coach says">
          <Card onPress={() => navigation.navigate('Workout', { planId: answered.id })} style={{ gap: 8 }}>
            <Stars value={answered.session.trainerRating ?? 0} />
            <Text>“{answered.session.trainerFeedback}”</Text>
            <Text kind="small" color="quiet">{answered.title}, {day(answered.session.startedAt)}</Text>
          </Card>
        </Section>
      )}
      {record && (
        <Section title="Latest record">
          <Card style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Text kind="strong">{record.exercise.name}</Text>
              <Text kind="small" color="quiet">{day(record.achievedAt)}</Text>
            </View>
            <Text kind="figure" color="bronze">{record.weight}<Text kind="strong" color="bronze"> kg</Text></Text>
          </Card>
        </Section>
      )}
    </Screen>
  );
};

export default TodayScreen;
