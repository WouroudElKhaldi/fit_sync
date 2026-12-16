import { categoriesOf, searchLibrary, type Library, type LibraryFilter, type LibraryItem } from '@fitsync/shared-types';
import React, { memo, useCallback, useMemo, useRef, useState } from 'react';
import { Animated, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useInsets } from '../ui/insets';
import { FONT, useTheme } from '../theme';
import { Button, Empty, Icon, IconButton, Text, useTabSpace } from '../ui';
import { ClockBand, type Clock } from '../ui/clock';
import { Chip, equipmentOf, namesOf, Thumb } from './parts';
import { ScrollContext } from '../ui/motion';
import Sheet from './Sheet';

type Key = 'muscleId' | 'equipmentId' | 'category' | 'level';
interface Group { title: string; options: { value: string; label: string }[] }

const groupsOf = (library: Library, key: Key): Group[] => {
  if (key === 'category') return [{ title: '', options: categoriesOf(library).map((c) => ({ value: c, label: c })) }];
  if (key === 'level') return [{ title: '', options: ['Beginner', 'Intermediate', 'Expert'].map((l) => ({ value: l, label: l })) }];
  const all = key === 'muscleId' ? library.muscles.map((m) => ({ value: m.id, label: m.name, group: m.category })) : library.equipment.map((e) => ({ value: e.id, label: e.name, group: e.kind ?? 'Other' }));
  return [...new Set(all.map((o) => o.group))].map((title) => ({ title, options: all.filter((o) => o.group === title) }));
};
const TITLES: Record<Key, string> = { muscleId: 'Muscle', equipmentId: 'Equipment', category: 'Kind', level: 'Level' };

interface Props {
  library: Library;
  filter: LibraryFilter;
  onFilter: (filter: LibraryFilter) => void;
  onOpen: (item: LibraryItem) => void;
  /** Shows a plus on every row */
  onAdd?: (item: LibraryItem) => void;
  header?: React.ReactElement;
  /** Only where the list is the whole page */
  clock?: Clock;
}

const Row = memo<{ library: Library; item: LibraryItem; onOpen: Props['onOpen']; onAdd?: Props['onAdd'] }>(({ library, item, onOpen, onAdd }) => {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', marginHorizontal: 18, borderBottomWidth: 1, borderColor: colors.border }}>
      <Pressable accessibilityRole="button" onPress={() => onOpen(item)} style={({ pressed }) => ({ flex: 1, minHeight: 96, flexDirection: 'row', alignItems: 'center', gap: 14, opacity: pressed ? 0.6 : 1 })}>
        <Thumb library={library} item={item} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text kind="strong" numberOfLines={2}>{item.name}</Text>
          <Text kind="small" color="quiet" numberOfLines={1}>{[equipmentOf(library, item)?.name, namesOf(library, item.primary)[0]].filter(Boolean).join(', ')}</Text>
        </View>
      </Pressable>
      {onAdd ? <IconButton icon="add" label={`Add ${item.name}`} color={colors.primary} onPress={() => onAdd(item)} /> : <Icon name="chevron-right" color={colors.faint} />}
    </View>
  );
});
Row.displayName = 'Row';

/** Searching happens on the phone: immediate, and also without internet. */
const ExerciseList: React.FC<Props> = ({ library, filter, onFilter, onOpen, onAdd, header, clock }) => {
  const { colors } = useTheme();
  const { bottom } = useInsets();
  const tabs = useTabSpace();
  const [choosing, setChoosing] = useState<Key | null>(null);
  const scroll = useRef(new Animated.Value(0)).current;
  const follow = useMemo(() => Animated.event([{ nativeEvent: { contentOffset: { y: scroll } } }], { useNativeDriver: Platform.OS !== 'web' }), [scroll]);
  const found = useMemo(() => searchLibrary(library, filter), [library, filter]);
  const row = useCallback(({ item }: { item: LibraryItem }) => <Row library={library} item={item} onOpen={onOpen} onAdd={onAdd} />, [library, onOpen, onAdd]);
  const labelOf = (key: Key) => groupsOf(library, key).flatMap((g) => g.options).find((o) => o.value === filter[key])?.label;

  return (
    <ScrollContext.Provider value={scroll}>
      <Animated.FlatList
        onScroll={follow}
        scrollEventThrottle={16}
        maxToRenderPerBatch={8}
        data={found}
        keyExtractor={(item) => item.id}
        keyboardShouldPersistTaps="handled"
        initialNumToRender={8}
        windowSize={7}
        contentContainerStyle={{ paddingBottom: (tabs || bottom) + 24 }}
        ListHeaderComponent={
          <View>
            {header}
            <View style={{ paddingHorizontal: 18, paddingTop: 14, gap: 12 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, height: 54, borderRadius: 27, paddingHorizontal: 14, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border }}>
                <Icon name="search" color={colors.faint} />
                <TextInput accessibilityLabel="Find an exercise" placeholder="Find an exercise" placeholderTextColor={colors.faint} value={filter.text ?? ''} onChangeText={(text) => onFilter({ ...filter, text })} autoCorrect={false} style={{ flex: 1, minWidth: 0, height: 50, color: colors.text, fontFamily: FONT.regular, fontSize: 16 }} />
                {!!filter.text && <IconButton size={36} icon="close" label="Clear the search" onPress={() => onFilter({ ...filter, text: '' })} />}
              </View>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 8, paddingHorizontal: 18, paddingVertical: 12 }}>
              {(['muscleId', 'equipmentId', 'category', 'level'] as const).map((key) => <Chip key={key} on={!!filter[key]} label={labelOf(key) ?? TITLES[key]} icon="expand-more" onPress={() => setChoosing(key)} />)}
            </ScrollView>
            <Text kind="small" color="quiet" style={{ paddingHorizontal: 18, paddingBottom: 4 }}>{found.length} exercises</Text>
          </View>
        }
        ListEmptyComponent={<Empty icon="search-off" title="No exercise fits all of this" note="Take one filter away." />}
        renderItem={row}
      />
      {choosing && (
        <Sheet open title={TITLES[choosing]} onClose={() => setChoosing(null)} footer={filter[choosing] && <Button look="plain" label="Show all" onPress={() => { onFilter({ ...filter, [choosing]: undefined }); setChoosing(null); }} />}>
          {groupsOf(library, choosing).map((group) => (
            <View key={group.title} style={{ gap: 10 }}>
              {!!group.title && <Text kind="strong">{group.title}</Text>}
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {group.options.map((o) => <Chip key={o.value} label={o.label} on={filter[choosing] === o.value} onPress={() => { onFilter({ ...filter, [choosing]: o.value }); setChoosing(null); }} />)}
              </View>
            </View>
          ))}
        </Sheet>
      )}
      {clock && <ClockBand scroll={scroll} after={250} {...clock} />}
    </ScrollContext.Provider>
  );
};

export default ExerciseList;
