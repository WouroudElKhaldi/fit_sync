import type { FoundPerson } from '@fitsync/shared-types';
import React, { useState } from 'react';
import { useApi } from '../lib/useApi';
import type { Props } from '../navigation';
import { Card, Empty, Loading, Problem, Screen } from '../ui';
import PersonList from './PersonList';

/** Followers of somebody, or who they follow. */
const PeopleListScreen: React.FC<Props<'PeopleList'>> = ({ route }) => {
  const { userId, which } = route.params;
  const { data, error, reload } = useApi<FoundPerson[]>(`/social/people/${userId}/${which}`);
  const [problem, setProblem] = useState<string | null>(null);
  return (
    <Screen back photo="full" title={which === 'followers' ? 'Followers' : 'Following'}>
      <Problem message={problem ?? error} onRetry={reload} />
      {!data && !error && <Loading />}
      {data && (data.length ? <PersonList people={data} onProblem={setProblem} /> : <Card><Empty icon="group" title="Nobody yet" /></Card>)}
    </Screen>
  );
};

export default PeopleListScreen;
