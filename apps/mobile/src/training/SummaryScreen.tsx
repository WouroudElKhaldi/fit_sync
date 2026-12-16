import type { PostPage } from '@fitsync/shared-types';
import React from 'react';
import { View } from 'react-native';
import { clock, minutesBetween } from '../lib/format';
import { useOffline } from '../lib/offline';
import { useApi } from '../lib/useApi';
import { usePlan } from '../lib/usePlans';
import type { Props } from '../navigation';
import PostCard from '../people/PostCard';
import { INK, ON_TONE, TONES, type Tone } from '../theme';
import { Button, Card, CountUp, Icon, Loading, Problem, Screen, Section, Text } from '../ui';
import { Enter } from '../ui/motion';

const average = (values: number[]) => (values.length ? clock(Math.round(values.reduce((a, b) => a + b, 0) / values.length)) : '–');

const SummaryScreen: React.FC<Props<'Summary'>> = ({ navigation, route }) => {
  const { planId } = route.params;
  const { data: plan, error, reload } = usePlan(planId);
  const { records, drafts, posts } = useOffline();
  const post = useApi<PostPage>(posts[planId] ? `/social/posts/${posts[planId]}` : null);
  const home = <Button big label="Back home" onPress={() => navigation.popToTop()} />;
  const session = plan?.session;
  if (!plan || !session) return <Screen title="Done" footer={home}>{error ? <Problem message={error} onRetry={reload} /> : <Loading />}</Screen>;

  const sets = plan.exercises.flatMap((e) => e.sets);
  const done = sets.filter((s) => s.status === 'COMPLETED' || s.status === 'MODIFIED');
  const heavy = session.totalVolume >= 1000;
  const draft = drafts[planId];
  const sent = !draft || draft.sent === draft.revision;
  const broken = records[planId] ?? [];
  const facts: [string, string, Tone][] = [
    [`${done.length}/${sets.length}`, 'sets done', 'lilac'],
    [String(minutesBetween(session.startedAt, session.completedAt ?? new Date().toISOString())), 'minutes', 'mint'],
    [average(done.flatMap((s) => s.durationSec ?? [])), 'for one set', 'chalk'],
    [average(done.flatMap((s) => s.restSec ?? [])), 'rest', 'chalk'],
  ];
  return (
    <Screen tall athlete="hammer" tone="peach" title={done.length ? 'Strong' : 'Closed'} note={plan.title} footer={home} onStage={
      <View style={{ alignSelf: 'flex-start', borderRadius: 28, paddingHorizontal: 20, paddingVertical: 14, backgroundColor: INK }}>
        <CountUp value={heavy ? session.totalVolume / 1000 : session.totalVolume} digits={heavy ? 1 : 0} unit={heavy ? 't' : 'kg'} color={TONES.peach} size={72} />
        <Text color="#ffffff">lifted today</Text>
      </View>
    }>
      {broken.length > 0 && (
        <Section title={broken.length === 1 ? 'New record' : 'New records'}>
          {broken.map((record, i) => (
            <Enter key={record.id} from={{ x: 30 }} delay={200 + i * 120}>
              <Card tone="peach" style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <Icon name="emoji-events" size={34} color={INK} />
                <Text kind="heading" color={INK} style={{ flex: 1 }}>{record.exercise.name}</Text>
                <Text kind="figure" color={INK} style={{ fontSize: 34, lineHeight: 38 }}>{record.weight} kg</Text>
              </Card>
            </Enter>
          ))}
        </Section>
      )}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        {facts.map(([value, label, tone]) => <Card key={label} tone={tone} style={{ flexGrow: 1, flexBasis: '45%' }}><Text kind="figure" color={INK}>{value}</Text><Text kind="small" color={ON_TONE.quiet}>{label}</Text></Card>)}
      </View>
      {post.data && <Section title="Your post"><Text kind="small" color="quiet">Your followers see this. You can delete it with the three dots.</Text><PostCard post={post.data} onGone={() => void navigation.popToTop()} /></Section>}
      <Text color="quiet" style={{ textAlign: 'center' }}>{sent ? 'Saved. If you have a coach, this is already with them.' : 'Saved on this phone. It is sent when you are online again.'}</Text>
    </Screen>
  );
};

export default SummaryScreen;
