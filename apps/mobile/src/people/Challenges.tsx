import { GOALS, resultText, type ChallengeView } from '@fitsync/shared-types';
import { useNavigation } from '@react-navigation/native';
import React from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useApi } from '../lib/useApi';
import Figure from '../library/Figure';
import { INK, ON_TONE, TONES, type Tone } from '../theme';
import { Avatar, Card, Empty, Icon, Section, Text } from '../ui';

export const daysLeft = (endsAt: string) => {
  const days = Math.ceil((new Date(endsAt).getTime() - Date.now()) / 86_400_000);
  return days <= 1 ? 'Last day' : `${days} days left`;
};
/** What has to happen now, in a few words. */
export const stateOf = (c: ChallengeView): { text: string; tone: Tone } => {
  const name = c.other.fullName.split(' ')[0];
  if (c.status === 'PENDING') return c.iAsked ? { text: `Waiting for ${name}`, tone: 'chalk' } : { text: `${name} asks you`, tone: 'peach' };
  if (c.status === 'FINISHED') return { text: c.won === 'me' ? 'You won' : c.won === 'them' ? `${name} won` : 'Equal', tone: c.won === 'me' ? 'mint' : 'chalk' };
  if (!c.mine) return { text: 'Your turn', tone: 'lilac' };
  return { text: `Waiting for ${name}`, tone: 'chalk' };
};
export const goalText = (c: ChallengeView) => (c.goal === 'FASTEST' ? `${c.target} reps, fastest` : GOALS[c.goal].name);

const One: React.FC<{ challenge: ChallengeView }> = ({ challenge: c }) => {
  const navigation = useNavigation();
  const { text, tone } = stateOf(c);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${c.exercise.name} with ${c.other.fullName}: ${text}`} onPress={() => navigation.navigate('Challenge', { challengeId: c.id })} style={({ pressed }) => ({ width: 252, height: 190, borderRadius: 26, padding: 16, overflow: 'hidden', backgroundColor: TONES[tone], transform: [{ scale: pressed ? 0.98 : 1 }] })}>
      <View pointerEvents="none" style={{ position: 'absolute', right: -6, bottom: -4 }}>{c.exercise.move ? <Figure move={c.exercise.move} equipment={c.exercise.equipment?.slug} height={132} onTone still /> : <Icon name="emoji-events" size={110} color={ON_TONE.raised} />}</View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Avatar name={c.other.fullName} photo={c.other.avatar} size={30} /><Text kind="strong" color={INK} numberOfLines={1} style={{ flex: 1 }}>{text}</Text></View>
      <Text kind="wall" color={INK} numberOfLines={3} style={{ fontSize: 27, lineHeight: 28, marginTop: 10, width: 150 }}>{c.exercise.name}</Text>
      <View style={{ marginTop: 'auto', width: 130 }}>
        <Text kind="small" color={INK}>{goalText(c)}</Text>
        <Text kind="small" color={ON_TONE.quiet}>{c.mine ? resultText(c.goal, c.mine) : c.status === 'FINISHED' ? 'Time is over' : daysLeft(c.endsAt)}</Text>
      </View>
    </Pressable>
  );
};

/** Open ones first, then the last few that are over. */
const Challenges: React.FC = () => {
  const navigation = useNavigation();
  const { data } = useApi<ChallengeView[]>('/social/challenges');
  if (!data) return null;
  const urgent = (c: ChallengeView) => (c.status === 'PENDING' && !c.iAsked ? 0 : c.status === 'ACCEPTED' && !c.mine ? 1 : c.status !== 'FINISHED' ? 2 : 3);
  const shown = [...data].sort((a, b) => urgent(a) - urgent(b)).slice(0, 12);
  return (
    <Section title="Challenges" action={shown.length ? { label: 'New challenge', onPress: () => navigation.navigate('NewChallenge') } : undefined}>
      {shown.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -18 }} contentContainerStyle={{ gap: 12, paddingHorizontal: 18 }}>{shown.map((c) => <One key={c.id} challenge={c} />)}</ScrollView>
      ) : <Card><Empty icon="emoji-events" title="No challenges yet" note="Pick an exercise and see who does more, you or somebody you follow." action={{ label: 'Challenge somebody', onPress: () => navigation.navigate('NewChallenge') }} /></Card>}
    </Section>
  );
};

export default Challenges;
