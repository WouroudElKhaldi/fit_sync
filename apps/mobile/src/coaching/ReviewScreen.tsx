import React, { useState } from 'react';
import { View } from 'react-native';
import { api } from '../lib/api';
import { useUser } from '../lib/auth';
import { dayInText, minutesBetween, weight } from '../lib/format';
import type { Person, TrainingSet } from '../lib/types';
import { useApi } from '../lib/useApi';
import type { Props } from '../navigation';
import { FONT } from '../theme';
import { Button, Card, Field, Line, Loading, Problem, Screen, Section, StarPicker, Text } from '../ui';

export interface ReviewSession {
  id: string;
  startedAt: string;
  completedAt: string | null;
  totalVolume: number;
  clientNotes: string | null;
  trainerFeedback: string | null;
  trainerRating: number | null;
  workoutPlan: { id: string; title: string; client: Person };
  loggedSets: (TrainingSet & { workoutExercise: { id: string; orderIndex: number; exercise: { name: string } } })[];
}

const ReviewScreen: React.FC<Props<'Review'>> = ({ navigation, route }) => {
  const { id } = useUser();
  const { data, error, reload } = useApi<ReviewSession[]>(`/workouts/sessions/trainer/${id}`);
  const session = data?.find((s) => s.id === route.params.sessionId);
  const [rating, setRating] = useState(0);
  const [feedback, setFeedback] = useState('');
  const [problem, setProblem] = useState<string | null>(null);

  if (!session?.completedAt) return <Screen back title="Review">{data || error ? <Problem message={error ?? 'This session is not there anymore.'} onRetry={reload} /> : <Loading />}</Screen>;
  const exercises = new Map<string, ReviewSession['loggedSets']>();
  for (const set of [...session.loggedSets].sort((a, b) => a.workoutExercise.orderIndex - b.workoutExercise.orderIndex || a.setIndex - b.setIndex)) exercises.set(set.workoutExercise.id, [...(exercises.get(set.workoutExercise.id) ?? []), set]);

  const send = async () => {
    if (!rating) return setProblem('Choose the stars first.');
    if (!feedback.trim()) return setProblem('Write a few words. They help more than the stars.');
    setProblem(null);
    try {
      await api('PATCH', `/workouts/sessions/${session.id}/feedback`, { trainerRating: rating, trainerFeedback: feedback.trim() });
      navigation.goBack();
    } catch (e) {
      setProblem((e as Error).message);
    }
  };

  return (
    <Screen back photo="squat" title={session.workoutPlan.title} note={`${session.workoutPlan.client.fullName}, ${dayInText(session.completedAt)} · ${weight(session.totalVolume)} in ${minutesBetween(session.startedAt, session.completedAt)} min`}>
      {!!session.clientNotes && <Card><Text>“{session.clientNotes}”</Text></Card>}
      {[...exercises.values()].map((sets) => (
        <Card key={sets[0].workoutExercise.id} style={{ gap: 10 }}>
          <Text kind="heading">{sets[0].workoutExercise.exercise.name}</Text>
          <View style={{ flexDirection: 'row' }}><Text kind="small" color="quiet" style={{ flex: 1 }}>Planned</Text><Text kind="small" color="quiet" style={{ flex: 1 }}>Done</Text></View>
          {sets.map((set) => {
            const done = set.status === 'COMPLETED' || set.status === 'MODIFIED';
            const reps = set.actualReps ?? set.expectedReps;
            const kg = set.actualWeight ?? set.expectedWeight;
            const less = reps < set.expectedReps || kg < set.expectedWeight;
            return (
              <View key={set.id} style={{ gap: 10 }}>
                <Line />
                <View style={{ flexDirection: 'row' }}>
                  <Text color="quiet" style={{ flex: 1 }}>{set.expectedReps} × {set.expectedWeight} kg</Text>
                  <Text color={!done ? 'faint' : less ? 'bronze' : 'text'} style={{ flex: 1, fontFamily: FONT.bold }}>{done ? `${reps} × ${kg} kg` : 'Not done'}</Text>
                </View>
              </View>
            );
          })}
        </Card>
      ))}
      <Section title="Your feedback">
        <Card style={{ gap: 14 }}>
          <StarPicker value={rating || (session.trainerRating ?? 0)} onChange={setRating} />
          <Field label="What went well, and what to change?" value={feedback} onChangeText={setFeedback} placeholder={session.trainerFeedback ?? undefined} multiline maxLength={5000} style={{ minHeight: 96, textAlignVertical: 'top' }} />
          {!!problem && <Text color="danger" accessibilityRole="alert">{problem}</Text>}
          <Button label="Send" onPress={send} />
        </Card>
      </Section>
    </Screen>
  );
};

export default ReviewScreen;
