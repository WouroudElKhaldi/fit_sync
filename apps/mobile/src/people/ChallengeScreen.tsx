import { carriesBody, GOALS, resultText, type ChallengeResult, type ChallengeView } from '@fitsync/shared-types';
import * as Haptics from 'expo-haptics';
import { useKeepAwake } from 'expo-keep-awake';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, View } from 'react-native';
import { api } from '../lib/api';
import { useUser } from '../lib/auth';
import { clock, dayInText } from '../lib/format';
import { useApi } from '../lib/useApi';
import { useWork } from '../lib/useWork';
import Figure from '../library/Figure';
import type { Props } from '../navigation';
import { INK, ON_TONE, TONES } from '../theme';
import { useSeconds } from '../training/SetTimer';
import { Avatar, Button, Card, Icon, Loading, Note, Problem, Screen, Section, Text } from '../ui';
import { useCalm } from '../ui/motion';
import Stepper from '../ui/Stepper';
import { daysLeft, goalText, stateOf } from './Challenges';

const buzz = () => {
  if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
};

/** 3, 2, 1, and the clock runs. The whole block is the stop button, so you hit it without looking. */
const Watch: React.FC<{ target: number | null; onDone: (seconds: number) => void }> = ({ target, onDone }) => {
  useKeepAwake();
  const calm = useCalm();
  const [left, setLeft] = useState(3);
  const [since, setSince] = useState<string>();
  const seconds = useSeconds(since);
  const pop = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    buzz();
    if (!calm) {
      pop.setValue(1.7);
      Animated.timing(pop, { toValue: 1, duration: 420, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    }
    if (left === 0) {
      setSince(new Date().toISOString());
      return;
    }
    const timer = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(timer);
  }, [left, calm, pop]);
  const stop = () => {
    buzz();
    onDone(Math.max(0.1, Math.round((Date.now() - new Date(since!).getTime()) / 100) / 10));
  };
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={since ? `${clock(seconds)}. Stop` : `Starts in ${left}`} disabled={!since} onPress={stop} style={{ height: 320, borderRadius: 34, alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: since ? TONES.lilac : TONES.peach }}>
      <Animated.View style={{ transform: [{ scale: pop }] }}><Text kind="figure" color={INK} allowFontScaling={false} style={{ fontSize: 128, lineHeight: 130, fontVariant: ['tabular-nums'] }}>{since ? clock(seconds) : left || 'Go'}</Text></Animated.View>
      <Text kind="heading" color={INK}>{since ? (target ? `Tap here after ${target} reps` : 'Tap here when you stop') : 'Get ready'}</Text>
    </Pressable>
  );
};

const Side: React.FC<{ name: string; face: string; photo?: string | null; result: ChallengeResult | null; challenge: ChallengeView; won: boolean; hidden?: string }> = ({ name, face, photo, result, challenge, won, hidden }) => (
  <View style={{ flex: 1, alignItems: 'center', gap: 8, borderRadius: 26, paddingVertical: 20, paddingHorizontal: 8, backgroundColor: won ? TONES.mint : TONES.chalk }}>
    {won && <View style={{ position: 'absolute', top: 8, right: 10 }}><Icon name="emoji-events" color={INK} size={28} /></View>}
    <Avatar name={face} photo={photo} size={64} />
    <Text kind="strong" color={INK} numberOfLines={1}>{name}</Text>
    <Text kind="figure" color={INK} numberOfLines={2} adjustsFontSizeToFit style={{ fontSize: 28, lineHeight: 30, textAlign: 'center' }}>{result ? resultText(challenge.goal, result) : '–'}</Text>
    {result ? challenge.fair && challenge.status === 'FINISHED' && <Text kind="small" color={ON_TONE.quiet}>{Math.round(result.score)} fair points</Text> : <Text kind="small" color={ON_TONE.quiet} style={{ textAlign: 'center' }}>{hidden ?? 'Not yet'}</Text>}
  </View>
);

const ChallengeScreen: React.FC<Props<'Challenge'>> = ({ navigation, route }) => {
  const me = useUser();
  const { data, error, reload, refreshing, refresh } = useApi<ChallengeView[]>('/social/challenges');
  const { note, run } = useWork();
  const [step, setStep] = useState<'rest' | 'watch' | 'form'>('rest');
  const [reps, setReps] = useState(0);
  const [kg, setKg] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const c = data?.find((x) => x.id === route.params.challengeId);
  if (!c) return <Screen back title="Challenge">{data ? <Card><Text>This challenge is over or was declined.</Text></Card> : error ? <Problem message={error} onRetry={reload} /> : <Loading />}</Screen>;

  const timed = c.goal === 'LONGEST' || c.goal === 'FASTEST';
  const ownBody = carriesBody({ category: c.exercise.category, move: c.exercise.move, equipment: c.exercise.equipment?.slug });
  const withWeight = c.goal === 'HEAVIEST' || (c.goal === 'MOST_REPS' && !ownBody);
  const { text, tone } = stateOf(c);
  const name = c.other.fullName.split(' ')[0];
  const myTurn = c.status === 'ACCEPTED' && !c.mine;
  const answer = (path: 'accept' | 'decline') => run(async () => {
    await api('POST', `/social/challenges/${c.id}/${path}`);
    if (path === 'decline') navigation.goBack();
    else await reload();
  });
  const start = () => {
    setReps(c.goal === 'FASTEST' ? c.target! : c.goal === 'HEAVIEST' ? 1 : 10);
    setKg(withWeight ? 20 : 0);
    setStep(timed ? 'watch' : 'form');
  };
  const send = () => run(async () => {
    await api('POST', `/social/challenges/${c.id}/result`, { reps: c.goal === 'LONGEST' ? 0 : reps, weight: kg, seconds });
    setStep('rest');
    await reload();
  });

  let footer: React.ReactNode;
  if (c.status === 'PENDING' && !c.iAsked) footer = <View style={{ flexDirection: 'row', gap: 10 }}><Button big look="plain" label="Decline" onPress={() => answer('decline')} style={{ flex: 1 }} /><Button big label="Accept" onPress={() => answer('accept')} style={{ flex: 1 }} /></View>;
  else if (myTurn && step === 'rest') footer = <Button big icon="play-arrow" label={timed ? 'Start the clock' : 'Enter what I did'} onPress={start} />;
  else if (myTurn && step === 'form') footer = <View style={{ flexDirection: 'row', gap: 10 }}><Button big look="plain" label="Again" onPress={() => setStep(timed ? 'watch' : 'rest')} style={{ flex: 1 }} /><Button big label="This is my result" disabled={c.goal !== 'LONGEST' && !reps} onPress={send} style={{ flex: 2, paddingHorizontal: 10 }} /></View>;
  else if (c.status === 'FINISHED') footer = <Button big icon="replay" label={`Challenge ${name} again`} onPress={() => navigation.replace('NewChallenge', { userId: c.other.id })} />;

  return (
    <Screen back art={c.exercise.move ? <Figure move={c.exercise.move} equipment={c.exercise.equipment?.slug} height={230} onTone="light" /> : <Icon name="emoji-events" size={150} color="rgba(255,255,255,0.4)" />} title={c.exercise.name} note={`${goalText(c)}, with ${c.other.fullName}`} footer={footer} refresh={{ refreshing, refresh }}>
      <Note note={note} />
      {step === 'watch' && myTurn ? <Watch target={c.goal === 'FASTEST' ? c.target : null} onDone={(time) => { setSeconds(time); setStep('form'); }} /> : step === 'form' && myTurn ? (
        <Card style={{ gap: 22 }}>
          {timed && <View style={{ alignItems: 'center' }}><Text kind="figure" style={{ fontSize: 84, lineHeight: 88 }}>{clock(Math.round(seconds))}</Text><Text color="quiet">{c.goal === 'FASTEST' ? `for ${c.target} reps` : 'your time'}</Text></View>}
          {!timed && <Stepper label="Reps" value={reps} max={1000} jump={c.goal === 'MOST_REPS' ? 10 : undefined} onChange={setReps} />}
          {withWeight && <Stepper label="Weight" unit="kg" value={kg} max={500} step={2.5} jump={10} onChange={setKg} />}
          <Text kind="small" color="quiet" style={{ textAlign: 'center' }}>You can send one result. Be honest, {name} trusts you.</Text>
        </Card>
      ) : (
        <>
          <Card tone={tone} style={{ gap: 2 }}><Text kind="heading" color={INK}>{text}</Text><Text color={ON_TONE.quiet}>{c.status === 'FINISHED' ? `Ended ${dayInText(c.mine?.at ?? c.endsAt)}` : `${daysLeft(c.endsAt)} · ${GOALS[c.goal].about}`}</Text></Card>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Side name="You" face={me.fullName} photo={me.avatar} result={c.mine} challenge={c} won={c.won === 'me'} />
            <Side name={name} face={c.other.fullName} photo={c.other.avatar} result={c.theirs} challenge={c} won={c.won === 'them'} hidden={c.theyDid ? 'Done. You see it after your turn.' : undefined} />
          </View>
          <Section title="Rules">
            <Card style={{ gap: 8 }}>
              <Text>Each of you has one try. The numbers stay hidden until both are done.</Text>
              <Text color="quiet">{c.fair ? 'Fair for every size: the result is compared to your own body. Age changes nothing.' : 'The plain number decides. Size changes nothing.'}</Text>
            </Card>
          </Section>
        </>
      )}
    </Screen>
  );
};

export default ChallengeScreen;
