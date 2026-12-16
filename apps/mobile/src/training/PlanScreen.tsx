import { useNavigation, useRoute } from '@react-navigation/native';
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { dayInText, startOfDay } from '../lib/format';
import type { Plan } from '../lib/types';
import { usePlans } from '../lib/usePlans';
import Sheet from '../library/Sheet';
import { FONT, INK, useTheme } from '../theme';
import { Button, Card, Empty, Icon, IconButton, Loading, Problem, Screen, Section, Text } from '../ui';
import { Enter } from '../ui/motion';
import { byDate, dayOfPlan, PlanRow, stateOf } from './plans';
import Week, { mondayOf } from './Week';

const plus = (date: Date, days: number) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);

/** A year and its twelve months: any month is three taps away. */
const MonthSheet: React.FC<{ open: boolean; at: Date; plans: Plan[]; onClose: () => void; onPick: (date: Date) => void }> = ({ open, at, plans, onClose, onPick }) => {
  const { colors } = useTheme();
  const [year, setYear] = useState(at.getFullYear());
  const now = new Date();
  return (
    <Sheet title="Go to a month" open={open} onClose={onClose}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton icon="chevron-left" label="Year before" background={colors.raised} onPress={() => setYear(year - 1)} />
        <Text kind="figure" accessibilityLiveRegion="polite">{year}</Text>
        <IconButton icon="chevron-right" label="Next year" background={colors.raised} onPress={() => setYear(year + 1)} />
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {Array.from({ length: 12 }, (_, month) => {
          const first = new Date(year, month, 1);
          const on = at.getFullYear() === year && at.getMonth() === month;
          const here = plans.filter((p) => { const d = dayOfPlan(p); return d !== null && new Date(d).getFullYear() === year && new Date(d).getMonth() === month; }).length;
          const current = now.getFullYear() === year && now.getMonth() === month;
          return (
            <Pressable key={month} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${first.toLocaleDateString([], { month: 'long' })} ${year}, ${here} workouts`} onPress={() => onPick(current ? now : first)} style={({ pressed }) => ({ flexBasis: '30%', flexGrow: 1, minHeight: 74, borderRadius: 20, alignItems: 'center', justifyContent: 'center', gap: 2, backgroundColor: on ? colors.fill : colors.raised, borderWidth: 2, borderColor: current ? colors.primary : 'transparent', transform: [{ scale: pressed ? 0.96 : 1 }] })}>
              <Text kind="strong" color={on ? 'onFill' : 'text'}>{first.toLocaleDateString([], { month: 'short' })}</Text>
              <Text kind="small" color={on ? 'onFill' : here ? 'quiet' : 'faint'}>{here || '–'}</Text>
            </Pressable>
          );
        })}
      </View>
      <Button look="plain" label="Today" onPress={() => onPick(now)} />
    </Sheet>
  );
};

/** One week on top. Below it the workouts of the day you tapped. */
const PlanScreen: React.FC = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const { data, error, reload, refreshing, refresh } = usePlans();
  const asked = (route.params as { date?: string } | undefined)?.date;
  const [chosen, setChosen] = useState(() => (asked ? new Date(asked) : new Date()));
  const [months, setMonths] = useState(false);

  const plans = [...(data ?? [])].sort(byDate);
  const start = startOfDay(chosen);
  const here = plans.filter((p) => dayOfPlan(p) === start);
  const loose = plans.filter((p) => dayOfPlan(p) === null);
  const next = plans.find((p) => stateOf(p) === 'planned' && (dayOfPlan(p) ?? 0) > start && (dayOfPlan(p) ?? 0) >= startOfDay(new Date()));
  const monday = mondayOf(chosen);
  const sunday = plus(monday, 6);
  const isPast = start < startOfDay(new Date());
  const title = chosen.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' });
  const month = (monday.getMonth() === sunday.getMonth() ? chosen : sunday).toLocaleDateString([], { month: 'long', year: 'numeric' });
  // Another week keeps the weekday. This week starts on today.
  const go = (weeks: number) => {
    const then = plus(chosen, weeks * 7);
    setChosen(mondayOf(then).getTime() === mondayOf(new Date()).getTime() ? new Date() : then);
  };

  return (
    <Screen athlete="hammer" tone="peach" title="Plan" back={route.name === 'MyPlan'} refresh={{ refreshing, refresh }} actions={<IconButton icon="add" label="Plan a workout" color="#ffffff" background={INK} onPress={() => navigation.navigate('Builder', { date: isPast ? undefined : chosen.toISOString() })} />}>
      <Card style={{ padding: 10, gap: 6 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <IconButton icon="chevron-left" label="Week before" onPress={() => go(-1)} />
          <Pressable accessibilityRole="button" accessibilityLabel={`${month}. Choose another month`} onPress={() => setMonths(true)} style={{ flex: 1, minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 2 }}>
            <Text kind="heading">{month}</Text><Icon name="expand-more" />
          </Pressable>
          <IconButton icon="chevron-right" label="Next week" onPress={() => go(1)} />
        </View>
        <Enter key={monday.getTime()} from={{ x: 18 }}><Week plans={plans} at={chosen} chosen={chosen} onChoose={setChosen} onSwipe={go} /></Enter>
      </Card>
      <Problem message={error} onRetry={reload} />
      {!data && !error && <Loading />}
      {data && (
        <Section title={start === startOfDay(new Date()) ? 'Today' : title} action={start === startOfDay(new Date()) ? undefined : { label: 'Today', onPress: () => setChosen(new Date()) }}>
          <Enter key={start} from={{ y: 10 }} style={{ gap: 10 }}>
            {here.map((plan) => <PlanRow key={plan.id} plan={plan} />)}
            {!here.length && <Card><Empty icon={isPast ? 'bedtime' : 'event-note'} title={isPast ? 'A rest day' : 'Nothing planned'} note={isPast ? undefined : next ? `Next: ${next.title}, ${dayInText(next.scheduledDate!)}.` : 'Plan your own workout, or ask a coach for one.'} action={isPast ? undefined : { label: 'Plan a workout', onPress: () => navigation.navigate('Builder', { date: chosen.toISOString() }) }} /></Card>}
          </Enter>
        </Section>
      )}
      {loose.length > 0 && <Section title="Without a date"><View style={{ gap: 10 }}>{loose.map((plan) => <PlanRow key={plan.id} plan={plan} />)}</View></Section>}
      {!!data && next && here.length > 0 && <Pressable accessibilityRole="button" onPress={() => setChosen(new Date(dayOfPlan(next)!))} style={{ minHeight: 44, justifyContent: 'center' }}><Text color="primary" style={{ fontFamily: FONT.bold, textAlign: 'center' }}>Next: {next.title}, {dayInText(next.scheduledDate!)}</Text></Pressable>}
      {months && <MonthSheet open at={chosen} plans={plans} onClose={() => setMonths(false)} onPick={(date) => { setChosen(date); setMonths(false); }} />}
    </Screen>
  );
};

export default PlanScreen;
