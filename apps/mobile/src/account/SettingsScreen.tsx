import React, { useState } from 'react';
import { View } from 'react-native';
import { api } from '../lib/api';
import { useAuth, useUser } from '../lib/auth';
import { useOffline, waiting } from '../lib/offline';
import type { User } from '../lib/types';
import { useApi } from '../lib/useApi';
import { useWork } from '../lib/useWork';
import { Button, Card, confirm, Field, Line, Loading, Note, Problem, Screen, Section, Text } from '../ui';
import LookSettings from './LookSettings';
import PrivacySettings, { type Privacy } from './PrivacySettings';
import TrainingSettings, { type Training } from './TrainingSettings';

type Account = User & Privacy & Training;

const SettingsScreen: React.FC = () => {
  const { id } = useUser();
  const { signOut } = useAuth();
  const unsent = waiting(useOffline());
  const { data, error, reload, setData } = useApi<Account>(`/users/${id}`);
  const [password, setPassword] = useState('');
  const { note, run } = useWork();

  // The switch moves at once. If the server says no, it goes back.
  const change = (changes: Partial<Account>) => {
    const before = data;
    setData((now) => now && { ...now, ...changes });
    void run(async () => {
      try {
        const saved = await api<Account>('PATCH', `/users/${id}`, changes);
        setData((now) => now && { ...now, ...saved });
      } catch (problem) {
        setData(() => before);
        throw problem;
      }
    });
  };
  const leave = async () => {
    if (unsent && !(await confirm('Sign out now?', 'This phone still has training that was not sent. It will be lost. Go online first to keep it.', 'Sign out'))) return;
    signOut();
  };
  const remove = async () => {
    if (!(await confirm('Delete your account?', 'Your workouts, records, posts and messages are deleted. This cannot be undone.', 'Delete account'))) return;
    await run(async () => { await api('DELETE', `/users/${id}`); signOut(); });
  };

  return (
    <Screen back athlete="barbell" tone="chalk" title="Settings">
      <Note note={note} />
      <LookSettings />
      <Problem message={error} onRetry={reload} />
      {!data && !error && <Loading />}
      {data && (
        <>
          <PrivacySettings value={data} onChange={change} />
          <TrainingSettings value={data} onChange={change} />
        </>
      )}
      <Section title="Account">
        <Card style={{ gap: 14 }}>
          {data && <Text kind="small" color="quiet">Signed in with {data.email}</Text>}
          <Field label="New password" hint="8 characters or more" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoComplete="new-password" />
          {!!password && <Button look="plain" label="Change password" disabled={password.length < 8} onPress={async () => { if (await run(() => api('PATCH', `/users/${id}`, { password }), 'Your password is changed.')) setPassword(''); }} />}
          <Line />
          <View style={{ gap: 10 }}>
            <Button look="plain" icon="logout" label="Sign out" onPress={leave} />
            <Button look="danger" label="Delete account" onPress={remove} />
          </View>
        </Card>
      </Section>
      <Text kind="small" color="faint">Photos by Shixart1985, Nenad Stojkovic, stoermchen, Semtrio (CC BY 2.0, cropped), InfoWire.dk, rawpixel and The Lazy Artist Gallery. Exercise photos name their photographer under the exercise.</Text>
    </Screen>
  );
};

export default SettingsScreen;
