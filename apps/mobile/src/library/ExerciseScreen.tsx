import { focusOf, type Library, type LibraryItem } from '@fitsync/shared-types';
import React from 'react';
import { mediaUrl } from '../lib/api';
import type { Props } from '../navigation';
import { Loading, Problem, Screen, type Shot } from '../ui';
import ExerciseDetails from './ExerciseDetails';
import { equipmentOf, namesOf } from './parts';
import { useLibrary } from './useLibrary';

/** The exercise itself, else its equipment, else somebody training the same muscles. */
const shotOf = (library: Library, item: LibraryItem): Shot => {
  if (item.image) return { uri: mediaUrl(item.image.url) };
  const equipment = equipmentOf(library, item);
  if (equipment?.image && equipment.slug !== 'body-only') return { uri: mediaUrl(equipment.image.url) };
  if (item.move) return focusOf([item.move]);
  const same = library.exercises.find((e) => e.image && e.equipmentId === item.equipmentId && e.category === item.category && e.primary.some((id) => item.primary.includes(id)));
  return same?.image ? { uri: mediaUrl(same.image.url) } : 'full';
};

const ExerciseScreen: React.FC<Props<'Exercise'>> = ({ navigation, route }) => {
  const { library, error, reload } = useLibrary();
  const item = library?.exercises.find((e) => e.id === route.params.exerciseId);
  if (!library || !item) return <Screen back title="Exercise">{error || library ? <Problem message={error ?? 'This exercise is no longer in the library.'} onRetry={reload} /> : <Loading />}</Screen>;
  return (
    <Screen back tall photo={shotOf(library, item)} title={item.name} note={[equipmentOf(library, item)?.name, namesOf(library, item.primary).join(', ')].filter(Boolean).join(' · ')}>
      <ExerciseDetails library={library} item={item} onSwitch={(next) => navigation.setParams({ exerciseId: next.id })} />
    </Screen>
  );
};

export default ExerciseScreen;
