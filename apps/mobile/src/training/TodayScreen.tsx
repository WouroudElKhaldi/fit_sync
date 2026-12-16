import { useNavigation } from '@react-navigation/native';
import React from 'react';
import { ScrollView, View } from 'react-native';
import HeaderActions from '../account/HeaderActions';
import { useUser } from '../lib/auth';
import { count, day, dayInText, sameDay, startOfDay, time } from '../lib/format';
import { discardDraft, discardPlan, useOffline } from '../lib/offline';
import type { Analytics, PersonalRecord } from '../lib/types';
import { useApi } from '../lib/useApi';
import { usePlans } from '../lib/usePlans';
import { INK, ON_TONE, onFloor, TONES, type Tone } from '../theme';
import { Button, Card, confirm, CountUp, Icon, Loading, Problem, Screen, Section, Stars, Text } from '../ui';
import type { Athlete } from '../ui/media';
import Ring from '../ui/Ring';
import { byDate, focusName, minutesOf, PlanPoster, stateOf } from './plans';
import Week from './Week';

/** Somebody else trains with you every day, Sunday first. */
const OF_THE_DAY: [Athlete, Tone][] = [['curls', 'lilac'], ['press', 'lilac'], ['hammer', 'peach'], ['barbell', 'mint'], ['kettlebell', 'lilac'], ['press', 'peach'], ['swing', 'mint']];

/** What to do now. One workout is big, everything else is below it. */
const TodayScreen: React.FC = () => {
  const user = useUser();
  const navigation = useNavigation();
  const plans = usePlans();
  const { drafts, plans: local } = useOffline();
  const analytics = useApi<Analytics>(`/workouts/plans/analytics/${user.id}`);
  const records = useApi<PersonalRecord[]>(`/biometrics/${user.id}/prs`);

  const today = startOfDay(new Date());
  const all = [...(plans.data ?? [])].sort(byDate);
  const open = all.filter((p) => stateOf(p) !== 'done');
  const now = open.find((p) => p.session) ?? open.find((p) => p.scheduledDate && startOfDay(p.scheduledDate) === today);
  const next = open.filter((p) => p !== now && p.scheduledDate && startOfDay(p.scheduledDate) > today).slice(0, 6);
  const doneToday = all.some((p) => p.session?.completedAt && sameDay(p.session.completedAt, new Date()));
  const answered = [...all].reverse().find((p) => p.session?.trainerFeedback);
  const summary = analytics.data?.summary;
  const record = records.data?.[0];
  const refused = [...Object.values(drafts).map((d) => ({ id: d.planId, title: d.title, problem: d.problem, drop: discardDraft })), ...Object.values(local).map((w) => ({ id: w.plan.id, title: w.plan.title, problem: w.problem, drop: discardPlan }))].filter((x) => x.problem);
  const refresh = () => void Promise.all([plans.refresh(), analytics.refresh(), records.refresh()]);
  const restNote = next[0] ? `Next one: ${next[0].title}, ${dayInText(next[0].scheduledDate!)}.` : 'Nothing is planned yet.';

  const hello = `Hi, ${user.fullName.split(' ')[0]}`;
  const [athlete, tone] = OF_THE_DAY[new Date().getDay()];
  const weekday = new Date().toLocaleDateString([], { weekday: 'long' });
  // The whole first screen is one thing: today's workout, or today's rest.
  const onStage = plans.data && (
    <View style={{ borderRadius: 28, padding: 16, gap: 12, backgroundColor: onFloor.background }}>
      {now ? (
        <>
          <View>
            <Text kind="small" color={TONES.lilac} style={{ fontFamily: 'Archivo_700Bold' }}>{now.session ? 'You already started' : `Today at ${time(now.scheduledDate!)}`}</Text>
            <Text kind="wall" color="#ffffff" numberOfLines={2} style={{ fontSize: 42, lineHeight: 42, marginTop: 2 }}>{now.title}</Text>
            <Text color={onFloor.quiet}>{focusName(now)} · {count(now.exercises.length, 'exercise')} · about {minutesOf(now)} min</Text>
          </View>
          <Button big icon="play-arrow" label={now.session ? 'Continue' : 'Start training'} onPress={() => navigation.navigate('Train', { planId: now.id })} style={{ backgroundColor: TONES.lilac }} ink />
        </>
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <View style={{ flex: 1 }}>
            <Text kind="wall" color="#ffffff" style={{ fontSize: 38, lineHeight: 38 }}>{doneToday ? 'Done for today' : 'Rest day'}</Text>
            <Text color={onFloor.quiet}>{doneToday ? 'Good work. Eat, drink, sleep.' : restNote}</Text>
          </View>
          <Button icon="add" label="Plan" onPress={() => navigation.navigate('Builder')} style={{ backgroundColor: TONES.lilac }} ink />
        </View>
      )}
    </View>
  );

  return (
    <Screen tall athlete={athlete} tone={tone} title={weekday} note={hello} onStage={onStage} actions={<HeaderActions />} refresh={{ refreshing: plans.refreshing, refresh }}>
      <Problem message={plans.error} onRetry={plans.reload} />
      {refused.map((x) => <Card key={x.id} style={{ gap: 12 }}><Text color="danger">“{x.title}” could not be saved: {x.problem}</Text><Button look="plain" label="Throw it away" onPress={async () => { if (await confirm(`Throw “${x.title}” away?`, 'It only exists on this phone.', 'Throw away')) x.drop(x.id); }} /></Card>)}
      {!plans.data && !plans.error && <Loading />}
      {plans.data && <Week plans={all} onChoose={(date) => navigation.navigate('MyPlan', { date: date.toISOString() })} />}

      {summary && (
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Card tone="chalk" style={{ flex: 1.15, alignItems: 'center', justifyContent: 'center', gap: 10 }}>
            <Ring size={124} width={15} value={summary.totalSessionsThisWeek / Math.max(1, summary.weeklyGoalDays)} color={ON_TONE.accent} track={ON_TONE.raised}>
              <Text kind="figure" color={INK}>{summary.totalSessionsThisWeek}<Text kind="strong" color={ON_TONE.quiet}>/{summary.weeklyGoalDays}</Text></Text>
            </Ring>
            <Text kind="small" color={INK} style={{ textAlign: 'center' }}>{summary.totalSessionsThisWeek >= summary.weeklyGoalDays ? 'Goal of the week reached' : 'workouts this week'}</Text>
          </Card>
          <View style={{ flex: 1, gap: 12 }}>
            <Card tone="mint" style={{ flex: 1, justifyContent: 'space-between', gap: 6 }}>
              <CountUp value={all.filter((p) => stateOf(p) === 'done').length} color={INK} size={46} />
              <Text kind="small" color={INK}>workouts done</Text>
            </Card>
            <Card tone="peach" onPress={() => navigation.navigate('Tabs', { screen: user.role === 'USER' ? 'Progress' : 'Training' })} label="Records" style={{ flex: 1, justifyContent: 'space-between', gap: 6 }}>
              {record ? <CountUp value={record.weight} unit="kg" digits={record.weight % 1 ? 1 : 0} color={INK} size={40} /> : <Icon name="emoji-events" size={36} color={INK} />}
              <Text kind="small" color={INK} numberOfLines={2}>{record ? `Record, ${record.exercise.name}` : 'No record yet'}</Text>
            </Card>
          </View>
        </View>
      )}
      {next.length > 0 && (
        <Section title="Coming up" action={{ label: 'See all', onPress: () => navigation.navigate('MyPlan') }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -18 }} contentContainerStyle={{ gap: 12, paddingHorizontal: 18 }}>
            {next.map((plan) => <PlanPoster key={plan.id} plan={plan} when={day(plan.scheduledDate!)} />)}
          </ScrollView>
        </Section>
      )}
      {answered?.session && (
        <Section title="Your coach says">
          <Card tone="lilac" onPress={() => navigation.navigate('Workout', { planId: answered.id })} style={{ gap: 10 }}>
            <Stars value={answered.session.trainerRating ?? 0} color={INK} />
            <Text kind="heading" color={INK}>“{answered.session.trainerFeedback}”</Text>
            <Text kind="small" color={ON_TONE.quiet}>{answered.title}, {day(answered.session.startedAt)}</Text>
          </Card>
        </Section>
      )}
      {user.role === 'USER' && <Button look="plain" icon="sports" label="Coaches" onPress={() => navigation.navigate('FindCoach')} />}
    </Screen>
  );
};

export default TodayScreen;
