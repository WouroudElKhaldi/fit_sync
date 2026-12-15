import type { LibraryFilter } from '@fitsync/shared-types';
import { useNavigation } from '@react-navigation/native';
import React, { useState } from 'react';
import { Image, View } from 'react-native';
import { mediaUrl } from '../lib/api';
import { useTheme } from '../theme';
import { Button, Card, Choice, Loading, Problem, Screen, ScreenHeader, Text } from '../ui';
import BodyMap, { sideOf } from './BodyMap';
import ExerciseList from './ExerciseList';
import { useLibrary } from './useLibrary';

const TABS = [{ value: 'exercises', label: 'Exercises' }, { value: 'muscles', label: 'Muscles' }, { value: 'equipment', label: 'Equipment' }];
const weightsText = (weights: number[]) => (weights.length > 10 ? `${weights[0]} to ${weights[weights.length - 1]} kg` : `${weights.join(', ')} kg`);

const LibraryScreen: React.FC = () => {
  const navigation = useNavigation();
  const { colors } = useTheme();
  const { library, error, reload } = useLibrary();
  const [tab, setTab] = useState('exercises');
  const [filter, setFilter] = useState<LibraryFilter>({});
  if (!library) return <Screen photo="rack" title="Library">{error ? <Problem message={error} onRetry={reload} /> : <Loading />}</Screen>;

  const show = (next: LibraryFilter) => {
    setFilter(next);
    setTab('exercises');
  };
  const stats = [{ value: library.exercises.length, label: 'exercises' }, { value: library.muscles.length, label: 'muscles' }, { value: library.equipment.length, label: 'equipment' }];
  const choice = <Choice options={TABS} value={tab} onChange={setTab} />;
  if (tab === 'exercises') {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <ExerciseList library={library} filter={filter} onFilter={setFilter} onOpen={(item) => navigation.navigate('Exercise', { exerciseId: item.id })} header={<><ScreenHeader photo="rack" title="Library" stats={stats} /><View style={{ padding: 18, paddingBottom: 0 }}>{choice}</View></>} />
      </View>
    );
  }
  return (
    <Screen photo="rack" title="Library" stats={stats}>
      {choice}
      {tab === 'muscles' && library.muscles.map((m) => (
        <Card key={m.id} style={{ flexDirection: 'row', gap: 16 }}>
          <BodyMap height={190} side={sideOf(m.map)} levels={Object.fromEntries(m.map.map((part) => [part, 1]))} label={`Where the ${m.name.toLowerCase()} is`} />
          <View style={{ flex: 1, gap: 4 }}>
            <Text kind="heading">{m.name}</Text>
            <Text kind="small" color="quiet">{m.latin}</Text>
            <Text>{m.does}</Text>
            <Text kind="small" color="quiet">{m.about}</Text>
            <Button look="plain" label="See exercises" onPress={() => show({ muscleId: m.id })} style={{ marginTop: 8 }} />
          </View>
        </Card>
      ))}
      {tab === 'equipment' && library.equipment.map((e) => (
        <Card key={e.id} style={{ gap: 6, overflow: 'hidden' }}>
          {e.image && <Image source={{ uri: mediaUrl(e.image.small) }} resizeMode="cover" style={{ height: 160, margin: -18, marginBottom: 10 }} />}
          <Text kind="heading">{e.name}</Text>
          <Text>{e.about}</Text>
          {e.weights.length > 1 && <Text kind="small" color="quiet">Usual weights: {weightsText(e.weights)}</Text>}
          {e.image && <Text kind="small" color="faint">Photo: {e.image.author}, {e.image.license}</Text>}
          <Button look="plain" label="See exercises" onPress={() => show({ equipmentId: e.id })} style={{ marginTop: 8 }} />
        </Card>
      ))}
    </Screen>
  );
};

export default LibraryScreen;
