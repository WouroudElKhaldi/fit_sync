import type { Library, LibraryEquipment, LibraryFilter, LibraryItem, LibraryMuscle } from '@fitsync/shared-types';
import { useNavigation } from '@react-navigation/native';
import { Image } from 'expo-image';
import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Platform, Pressable, ScrollView, View } from 'react-native';
import { mediaUrl } from '../lib/api';
import { INK, LILAC, useTheme } from '../theme';
import { Button, Card, Choice, Loading, Page, Problem, Screen, ScreenHeader, Text, useTabSpace } from '../ui';
import { ClockBand, type Clock } from '../ui/clock';
import { ScrollContext } from '../ui/motion';
import BodyMap, { sideOf } from './BodyMap';
import ExerciseList from './ExerciseList';
import { useLibrary } from './useLibrary';

type Tab = 'exercises' | 'muscles' | 'equipment';
const TABS = [{ value: 'exercises', label: 'Exercises' }, { value: 'muscles', label: 'Muscles' }, { value: 'equipment', label: 'Equipment' }];
const lit = (muscle: LibraryMuscle) => Object.fromEntries(muscle.map.map((part) => [part, 4]));
const weightsText = (weights: number[]) => (weights.length > 10 ? `${weights[0]} to ${weights[weights.length - 1]} kg` : `${weights.join(', ')} kg`);

const MuscleCard = memo<{ muscle: LibraryMuscle; onShow: (filter: LibraryFilter) => void }>(({ muscle: m, onShow }) => (
  <Card style={{ flexDirection: 'row', gap: 16 }}>
    <BodyMap height={190} side={sideOf(m.map)} levels={lit(m)} label={`Where the ${m.name.toLowerCase()} is`} />
    <View style={{ flex: 1, gap: 4 }}>
      <Text kind="heading">{m.name}</Text>
      <Text kind="small" color="quiet">{m.latin}</Text>
      <Text>{m.does}</Text>
      <Text kind="small" color="quiet">{m.about}</Text>
      <Button look="plain" label="See exercises" onPress={() => onShow({ muscleId: m.id })} style={{ marginTop: 8 }} />
    </View>
  </Card>
));
MuscleCard.displayName = 'MuscleCard';

const EquipmentCard = memo<{ item: LibraryEquipment; onShow: (filter: LibraryFilter) => void }>(({ item: e, onShow }) => (
  <Card style={{ gap: 6, overflow: 'hidden' }}>
    {e.image && <Image source={{ uri: mediaUrl(e.image.url) }} contentFit="cover" transition={200} accessible={false} style={{ height: 170, margin: -18, marginBottom: 10 }} />}
    <Text kind="heading">{e.name}</Text>
    <Text>{e.about}</Text>
    {e.weights.length > 1 && <Text kind="small" color="quiet">Usual weights: {weightsText(e.weights)}</Text>}
    {e.image && <Text kind="small" color="faint">Photo: {e.image.author}, {e.image.license}</Text>}
    <Button look="plain" label="See exercises" onPress={() => onShow({ equipmentId: e.id })} style={{ marginTop: 8 }} />
  </Card>
));
EquipmentCard.displayName = 'EquipmentCard';

const MuscleStrip = memo<{ library: Library; chosen?: string; onChoose: (id: string | undefined) => void }>(({ library, chosen, onChoose }) => {
  const { colors } = useTheme();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingHorizontal: 18, paddingTop: 16 }}>
      {library.muscles.map((m) => {
        const on = chosen === m.id;
        return (
          <Pressable key={m.id} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${m.name} exercises`} onPress={() => onChoose(on ? undefined : m.id)} style={{ width: 92, alignItems: 'center', gap: 6, paddingVertical: 10, borderRadius: 22, backgroundColor: on ? LILAC : colors.card, borderWidth: 1, borderColor: on ? LILAC : colors.border }}>
            <BodyMap height={104} side={sideOf(m.map)} levels={lit(m)} label={m.name} onTone={on} />
            <Text kind="small" color={on ? INK : 'text'} numberOfLines={1} style={{ fontFamily: 'Archivo_700Bold' }}>{m.name}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
});
MuscleStrip.displayName = 'MuscleStrip';

/** A long list of cards under its own header. */
function Cards<T extends { id: string }>({ data, header, clock, render }: { data: T[]; header: React.ReactElement; clock: Clock; render: (item: T) => React.ReactElement }) {
  const tabs = useTabSpace();
  const scroll = useRef(new Animated.Value(0)).current;
  const follow = useMemo(() => Animated.event([{ nativeEvent: { contentOffset: { y: scroll } } }], { useNativeDriver: Platform.OS !== 'web' }), [scroll]);
  return (
    <ScrollContext.Provider value={scroll}>
      <Animated.FlatList data={data as never[]} keyExtractor={(item: T) => item.id} onScroll={follow} scrollEventThrottle={16} initialNumToRender={3} maxToRenderPerBatch={4} windowSize={5} ListHeaderComponent={header} contentContainerStyle={{ paddingBottom: tabs + 24 }} renderItem={({ item }) => <View style={{ paddingHorizontal: 18, paddingTop: 14 }}>{render(item as T)}</View>} />
      <ClockBand scroll={scroll} after={250} {...clock} />
    </ScrollContext.Provider>
  );
}

/** The three pages stay alive, so going from one to the other is immediate. */
const LibraryScreen: React.FC = () => {
  const navigation = useNavigation();
  const { library, error, reload } = useLibrary();
  const [tab, setTab] = useState<Tab>('exercises');
  const [filter, setFilter] = useState<LibraryFilter>({});
  const [prepared, setPrepared] = useState(false);
  const ready = !!library;
  useEffect(() => {
    if (!ready) return;
    // The other two are made ready when the first one stands.
    const timer = setTimeout(() => setPrepared(true), 700);
    return () => clearTimeout(timer);
  }, [ready]);
  const show = useCallback((next: LibraryFilter) => {
    setFilter(next);
    setTab('exercises');
  }, []);
  const open = useCallback((item: LibraryItem) => navigation.navigate('Exercise', { exerciseId: item.id }), [navigation]);
  const chooseMuscle = useCallback((muscleId: string | undefined) => setFilter((before) => ({ ...before, muscleId })), []);

  if (!library) return <Screen athlete="kettlebell" tone="mint" title="Library">{error ? <Problem message={error} onRetry={reload} /> : <Loading />}</Screen>;
  const choice = <View style={{ padding: 18, paddingBottom: 0 }}><Choice options={TABS} value={tab} onChange={(value) => setTab(value as Tab)} /></View>;
  const pages: Record<Tab, React.ReactElement> = {
    exercises: <ExerciseList library={library} filter={filter} onFilter={setFilter} onOpen={open} clock={{ header: 'dark', on: tab === 'exercises' }} header={<><ScreenHeader athlete="kettlebell" tone="mint" title="Library" note={`${library.exercises.length} exercises, step by step`} />{choice}<MuscleStrip library={library} chosen={filter.muscleId} onChoose={chooseMuscle} /></>} />,
    muscles: <Cards data={library.muscles} clock={{ header: 'dark', on: tab === 'muscles' }} header={<><ScreenHeader athlete="flex" tone="lilac" title="Muscles" />{choice}</>} render={(m) => <MuscleCard muscle={m} onShow={show} />} />,
    equipment: <Cards data={library.equipment} clock={{ header: 'light', on: tab === 'equipment' }} header={<><ScreenHeader photo="equipment" title="Equipment" note={`${library.equipment.length} tools: what they are for, and their weights`} />{choice}</>} render={(e) => <EquipmentCard item={e} onShow={show} />} />,
  };
  return (
    <Page>
      {(Object.keys(pages) as Tab[]).map((key) => (key === tab || prepared) && <View key={key} style={{ flex: 1, display: key === tab ? 'flex' : 'none' }}>{pages[key]}</View>)}
    </Page>
  );
};

export default LibraryScreen;
