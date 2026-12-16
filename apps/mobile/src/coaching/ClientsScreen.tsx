import { useNavigation } from '@react-navigation/native';
import React, { useState } from 'react';
import { dayInText } from '../lib/format';
import type { Client } from '../lib/types';
import { useApi } from '../lib/useApi';
import { Card, Empty, Field, Loading, PersonRow, Problem, Screen } from '../ui';

const lastTrained = (client: Client) => client.workoutPlans.flatMap((p) => (p.session?.completedAt ? [p.session.completedAt] : [])).sort().at(-1);

const ClientsScreen: React.FC = () => {
  const navigation = useNavigation();
  const { data, error, reload, refreshing, refresh } = useApi<Client[]>('/trainers/clients');
  const [query, setQuery] = useState('');
  const shown = (data ?? []).filter((c) => c.fullName.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <Screen athlete="barbell" tone="peach" title="Clients" refresh={{ refreshing, refresh }}>
      <Problem message={error} onRetry={reload} />
      {!data && !error && <Loading />}
      {data && data.length > 5 && <Field label="Find a client" value={query} onChangeText={setQuery} autoCorrect={false} />}
      {data && (
        <Card style={{ paddingVertical: 10 }}>
          {shown.map((client) => {
            const last = lastTrained(client);
            return <PersonRow key={client.id} name={client.fullName} note={last ? `Trained ${dayInText(last)}` : 'No session yet'} onPress={() => navigation.navigate('Client', { clientId: client.id })} />;
          })}
          {!shown.length && <Empty icon="group-add" title={data.length ? 'Nobody matches' : 'No clients yet'} note={data.length ? undefined : 'Athletes find you in the app and send a request.'} />}
        </Card>
      )}
    </Screen>
  );
};

export default ClientsScreen;
