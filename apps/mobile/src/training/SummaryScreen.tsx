import React from 'react';
import { View } from 'react-native';
import { clock, minutesBetween } from '../lib/format';
import { useOffline } from '../lib/offline';
import { usePlan } from '../lib/usePlans';
import type { Props } from '../navigation';
import { INK, LILAC } from '../theme';
import { Button, Card, CountUp, Icon, Loading, Problem, Screen, Section, Text } from '../ui';
import { Enter } from '../ui/motion';

const average = (values: number[]) => (values.length ? clock(Math.round(values.reduce((a, b) => a + b, 0) / values.length)) : '–');

const SummaryScreen: React.FC<Props<'Summary'>> = ({ navigation, route }) => {
  const { planId } = route.params;
  const { data: plan, error, reload } = usePlan(planId);
  const { records, drafts } = useOffline();
  const home = <Button big label="Back home" onPress={() => navigation.popToTop()} />;
  const session = plan?.session;
  if (!plan || !session) return <Screen title="Done" footer={home}>{error ? <Problem message={error} onRetry={reload} /> : <Loading />}</Screen>;

  const sets = plan.exercises.flatMap((e) => e.sets);
  const done = sets.filter((s) => s.status === 'COMPLETED' || s.status === 'MODIFIED');
  const heavy = session.totalVolume >= 1000;
  const draft = drafts[planId];
  const sent = !draft || draft.sent === draft.revision;
  const broken = records[planId] ?? [];
  const facts: [string, string][] = [
    [`${done.length}/${sets.length}`, 'sets done'],
    [String(minutesBetween(session.startedAt, session.completedAt ?? new Date().toISOString())), 'minutes'],
    [average(done.flatMap((s) => s.durationSec ?? [])), 'for one set'],
    [average(done.flatMap((s) => s.restSec ?? [])), 'rest'],
  ];
  return (
    <Screen tall photo="squat" title={done.length ? 'Strong work' : 'Workout closed'} note={plan.title} footer={home}>
      <Card style={{ backgroundColor: LILAC, borderWidth: 0, alignItems: 'center', paddingVertical: 28 }}>
        <CountUp value={heavy ? session.totalVolume / 1000 : session.totalVolume} digits={heavy ? 1 : 0} unit={heavy ? 't' : 'kg'} color={INK} size={84} />
        <Text color={INK}>lifted today</Text>
      </Card>
      {broken.length > 0 && (
        <Section title={broken.length === 1 ? 'New record' : 'New records'}>
          {broken.map((record, i) => (
            <Enter key={record.id} from={{ x: 30 }} delay={200 + i * 120}>
              <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <Icon name="emoji-events" size={32} color="#d69440" />
                <Text kind="strong" style={{ flex: 1 }}>{record.exercise.name}</Text>
                <Text kind="figure" color="bronze" style={{ fontSize: 34, lineHeight: 38 }}>{record.weight} kg</Text>
              </Card>
            </Enter>
          ))}
        </Section>
      )}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        {facts.map(([value, label]) => <Card key={label} style={{ flexGrow: 1, flexBasis: '45%', alignItems: 'center' }}><Text kind="figure">{value}</Text><Text kind="small" color="quiet">{label}</Text></Card>)}
      </View>
      <Text color="quiet" style={{ textAlign: 'center' }}>{sent ? 'Saved. If you have a coach, this is already with them.' : 'Saved on this phone. It is sent when you are online again.'}</Text>
    </Screen>
  );
};

export default SummaryScreen;
