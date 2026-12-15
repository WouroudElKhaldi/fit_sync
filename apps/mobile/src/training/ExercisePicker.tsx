import type { Library, LibraryFilter, LibraryItem } from '@fitsync/shared-types';
import React, { useState } from 'react';
import { Modal, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ExerciseDetails from '../library/ExerciseDetails';
import ExerciseList from '../library/ExerciseList';
import Sheet from '../library/Sheet';
import { useLibrary } from '../library/useLibrary';
import { useTheme } from '../theme';
import { Button, IconButton, Loading, Problem, Text } from '../ui';

/** Find an exercise, look at it, choose the equipment. The plus takes it straight away. */
const ExercisePicker: React.FC<{ open: boolean; onClose: () => void; onPick: (exercise: LibraryItem, library: Library) => void }> = ({ open, onClose, onPick }) => {
  const { colors } = useTheme();
  const { top } = useSafeAreaInsets();
  const { library, error, reload } = useLibrary();
  const [filter, setFilter] = useState<LibraryFilter>({});
  const [shown, setShown] = useState<LibraryItem | null>(null);
  const pick = (item: LibraryItem) => {
    setShown(null);
    onPick(item, library!);
  };
  return (
    <Modal visible={open} animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: colors.background, paddingTop: top + 6 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: 18, paddingRight: 8 }}>
          <Text kind="heading" accessibilityRole="header" style={{ flex: 1 }}>Choose an exercise</Text>
          <IconButton icon="close" label="Close" onPress={onClose} />
        </View>
        {library ? <ExerciseList library={library} filter={filter} onFilter={setFilter} onOpen={setShown} onAdd={pick} /> : error ? <View style={{ padding: 18 }}><Problem message={error} onRetry={reload} /></View> : <Loading />}
      </View>
      {library && shown && <Sheet open title={shown.name} onClose={() => setShown(null)} footer={<Button big icon="add" label="Choose this one" onPress={() => pick(shown)} />}><ExerciseDetails library={library} item={shown} onSwitch={setShown} /></Sheet>}
    </Modal>
  );
};

export default ExercisePicker;
