import { focusOf } from '@fitsync/shared-types';
import React from 'react';
import type { Props } from '../navigation';
import { Loading, Problem, Screen } from '../ui';
import ExerciseDetails from './ExerciseDetails';
import { equipmentOf, namesOf } from './parts';
import { useLibrary } from './useLibrary';

const ExerciseScreen: React.FC<Props<'Exercise'>> = ({ navigation, route }) => {
  const { library, error, reload } = useLibrary();
  const item = library?.exercises.find((e) => e.id === route.params.exerciseId);
  if (!library || !item) return <Screen back title="Exercise">{error || library ? <Problem message={error ?? 'This exercise is no longer in the library.'} onRetry={reload} /> : <Loading />}</Screen>;
  return (
    <Screen back photo={focusOf([item.move])} title={item.name} note={[equipmentOf(library, item)?.name, namesOf(library, item.primary).join(', ')].filter(Boolean).join(' · ')}>
      <ExerciseDetails library={library} item={item} onSwitch={(next) => navigation.setParams({ exerciseId: next.id })} />
    </Screen>
  );
};

export default ExerciseScreen;
