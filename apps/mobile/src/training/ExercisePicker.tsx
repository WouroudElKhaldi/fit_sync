import React, { useEffect, useState } from 'react';
import { FlatList, Modal, Pressable, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '../lib/api';
import type { LibraryExercise } from '../lib/types';
import { FONT, useTheme } from '../theme';
import { Empty, Icon, IconButton, Loading, Text } from '../ui';

interface Page { data: LibraryExercise[]; totalPages: number }
const describe = (e: LibraryExercise) => [e.equipment?.name ?? 'No equipment', e.muscles.find((m) => m.targetType === 'PRIMARY')?.muscle.name].filter(Boolean).join(', ');

/** Searches the whole library on the server, 30 at a time. */
const ExercisePicker: React.FC<{ open: boolean; onClose: () => void; onPick: (exercise: LibraryExercise) => void }> = ({ open, onClose, onPick }) => {
  const { colors } = useTheme();
  const { top, bottom } = useSafeAreaInsets();
  const [search, setSearch] = useState({ text: '', page: 1 });
  const [items, setItems] = useState<LibraryExercise[] | null>(null);
  const [pages, setPages] = useState(1);
  const [problem, setProblem] = useState('');

  useEffect(() => {
    if (!open) return;
    let current = true;
    const timer = setTimeout(() => {
      api<Page>('GET', `/exercises?page=${search.page}&limit=30&search=${encodeURIComponent(search.text.trim())}`)
        .then((found) => {
          if (!current) return;
          setItems((before) => (search.page === 1 ? found.data : [...(before ?? []), ...found.data]));
          setPages(found.totalPages);
          setProblem('');
        })
        .catch((error: Error) => current && setProblem(error.message));
    }, 250);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [search, open]);

  return (
    <Modal visible={open} animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: colors.background, paddingTop: top + 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12 }}>
          <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, height: 52, borderRadius: 14, paddingHorizontal: 14, backgroundColor: colors.card }}>
            <Icon name="search" color={colors.faint} />
            <TextInput accessibilityLabel="Find an exercise" placeholder="Find an exercise" placeholderTextColor={colors.faint} value={search.text} onChangeText={(text) => setSearch({ text, page: 1 })} autoCorrect={false} style={{ flex: 1, height: 52, color: colors.text, fontFamily: FONT.regular, fontSize: 16 }} />
          </View>
          <IconButton icon="close" label="Close" onPress={onClose} />
        </View>
        {!!problem && <Text color="danger" style={{ padding: 18 }}>{problem}</Text>}
        {!items && !problem && <Loading />}
        {items && (
          <FlatList
            data={items}
            keyExtractor={(item) => item.id}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ padding: 18, paddingBottom: bottom + 24 }}
            onEndReachedThreshold={0.4}
            onEndReached={() => search.page < pages && setSearch({ ...search, page: search.page + 1 })}
            ListEmptyComponent={<Empty icon="search-off" title="Nothing found" />}
            renderItem={({ item }) => (
              <Pressable accessibilityRole="button" onPress={() => onPick(item)} style={({ pressed }) => ({ minHeight: 62, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderColor: colors.border, opacity: pressed ? 0.6 : 1 })}>
                <View style={{ flex: 1 }}>
                  <Text kind="strong">{item.name}</Text>
                  <Text kind="small" color="quiet">{describe(item)}</Text>
                </View>
                <Icon name="add" color={colors.primary} />
              </Pressable>
            )}
          />
        )}
      </View>
    </Modal>
  );
};

export default ExercisePicker;
