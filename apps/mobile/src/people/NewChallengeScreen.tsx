import { GOALS, type ChallengeGoal, type ChallengeView, type FoundPerson, type LibraryItem } from '@fitsync/shared-types';
import React, { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { api } from '../lib/api';
import { useUser } from '../lib/auth';
import { useApi } from '../lib/useApi';
import { useWork } from '../lib/useWork';
import Figure from '../library/Figure';
import { useLibrary } from '../library/useLibrary';
import type { Props } from '../navigation';
import { INK, TONES, useTheme } from '../theme';
import ExercisePicker from '../training/ExercisePicker';
import { Avatar, Button, Card, Choice, Empty, Icon, Loading, Note, Problem, Screen, Section, Text } from '../ui';
import Stepper from '../ui/Stepper';
import Toggle from '../ui/Toggle';

const IDEAS = ['Pushups', 'Plank', 'Pullups', 'Bodyweight Squat', 'Barbell Squat'];

const NewChallengeScreen: React.FC<Props<'NewChallenge'>> = ({ navigation, route }) => {
  const { id } = useUser();
  const { colors } = useTheme();
  const { library } = useLibrary();
  const people = useApi<FoundPerson[]>(`/social/people/${id}/following`);
  const [who, setWho] = useState<string | null>(route.params?.userId ?? null);
  const [exercise, setExercise] = useState<LibraryItem | null>(null);
  const [goal, setGoal] = useState<ChallengeGoal>('MOST_REPS');
  const [target, setTarget] = useState(50);
  const [days, setDays] = useState('7');
  const [fair, setFair] = useState(true);
  const [picking, setPicking] = useState(false);
  const { note, run } = useWork();

  const choose = (item: LibraryItem) => {
    setExercise(item);
    setPicking(false);
    setGoal(item.measure === 'TIME' ? 'LONGEST' : 'MOST_REPS');
  };
  const goals: ChallengeGoal[] = exercise?.measure === 'TIME' ? ['LONGEST'] : ['MOST_REPS', 'FASTEST', 'HEAVIEST'];
  const ideas = IDEAS.flatMap((name) => library?.exercises.find((e) => e.name === name) ?? []);
  const name = people.data?.find((p) => p.id === who)?.fullName.split(' ')[0];
  const send = () => run(async () => {
    const challenge = await api<ChallengeView>('POST', '/social/challenges', { userId: who, exerciseId: exercise!.id, goal, target: goal === 'FASTEST' ? target : null, days: Number(days), fair });
    navigation.replace('Challenge', { challengeId: challenge.id });
  });

  return (
    <Screen back photo="pushup" title="New challenge" footer={<Button big icon="emoji-events" label={name ? `Challenge ${name}` : 'Send challenge'} disabled={!who || !exercise} onPress={send} />}>
      <Section title="Who">
        <Problem message={people.error} onRetry={people.reload} />
        {!people.data && !people.error && <Loading />}
        {people.data?.length === 0 && <Card><Empty icon="group-add" title="You follow nobody yet" note="You can challenge the people you follow." action={{ label: 'Find people', onPress: () => navigation.navigate('FindPeople') }} /></Card>}
        {!!people.data?.length && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -18 }} contentContainerStyle={{ gap: 6, paddingHorizontal: 18 }}>
            {people.data.map((p) => (
              <Pressable key={p.id} accessibilityRole="radio" accessibilityState={{ checked: p.id === who }} accessibilityLabel={p.fullName} onPress={() => setWho(p.id)} style={{ width: 84, alignItems: 'center', gap: 6, paddingVertical: 4 }}>
                <View style={{ padding: 3, borderRadius: 40, borderWidth: 3, borderColor: p.id === who ? colors.primary : 'transparent' }}><Avatar name={p.fullName} photo={p.avatar} size={60} /></View>
                <Text kind="small" color={p.id === who ? 'text' : 'quiet'} numberOfLines={1}>{p.fullName.split(' ')[0]}</Text>
              </Pressable>
            ))}
          </ScrollView>
        )}
      </Section>
      <Section title="Exercise" action={exercise ? { label: 'Change', onPress: () => setPicking(true) } : undefined}>
        {exercise ? (
          <Card tone="lilac" onPress={() => setPicking(true)} label={`${exercise.name}. Change`} style={{ height: 150, overflow: 'hidden', justifyContent: 'center' }}>
            <View pointerEvents="none" style={{ position: 'absolute', right: 6, top: 4 }}>{exercise.move ? <Figure move={exercise.move} equipment={library?.equipment.find((e) => e.id === exercise.equipmentId)?.slug} height={142} onTone /> : <Icon name="fitness-center" size={90} color={INK} />}</View>
            <Text kind="wall" color={INK} numberOfLines={3} style={{ fontSize: 32, lineHeight: 33, width: '56%' }}>{exercise.name}</Text>
          </Card>
        ) : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            {ideas.map((item) => <Button key={item.id} look="plain" label={item.name} onPress={() => choose(item)} />)}
            <Button icon="search" label="All exercises" onPress={() => setPicking(true)} />
          </View>
        )}
      </Section>
      {exercise && (
        <Section title="Who wins">
          <View style={{ gap: 8 }}>
            {goals.map((one) => (
              <Pressable key={one} accessibilityRole="radio" accessibilityState={{ checked: goal === one }} onPress={() => setGoal(one)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, borderRadius: 22, paddingHorizontal: 16, backgroundColor: goal === one ? TONES.lilac : colors.card, borderWidth: 1, borderColor: goal === one ? TONES.lilac : colors.border }}>
                <View style={{ flex: 1 }}><Text kind="strong" color={goal === one ? INK : 'text'}>{GOALS[one].name}</Text><Text kind="small" color={goal === one ? INK : 'quiet'}>{GOALS[one].about}</Text></View>
                <Icon name={goal === one ? 'radio-button-checked' : 'radio-button-unchecked'} color={goal === one ? INK : colors.faint} />
              </Pressable>
            ))}
          </View>
          {goal === 'FASTEST' && <Card><Stepper label="Reps to do" value={target} min={5} max={500} step={5} jump={25} onChange={setTarget} /></Card>}
        </Section>
      )}
      <Section title="Time to do it"><Choice options={[{ value: '3', label: '3 days' }, { value: '7', label: 'A week' }, { value: '30', label: 'A month' }]} value={days} onChange={setDays} /></Section>
      <Card><Toggle label="Fair for every size" note="Compares what you do to your own body, so a small person can win against a big one. Age changes nothing." value={fair} onChange={setFair} /></Card>
      <Note note={note} />
      <ExercisePicker open={picking} onClose={() => setPicking(false)} onPick={choose} />
    </Screen>
  );
};

export default NewChallengeScreen;
