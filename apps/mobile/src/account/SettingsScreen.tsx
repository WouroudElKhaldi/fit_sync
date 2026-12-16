import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { api } from '../lib/api';
import { useAuth, useUser } from '../lib/auth';
import { useOffline, waiting } from '../lib/offline';
import type { User } from '../lib/types';
import { useApi } from '../lib/useApi';
import { useTheme } from '../theme';
import LookSettings from './LookSettings';
import { Button, Card, confirm, Field, IconButton, Loading, Problem, Screen, Section, Text } from '../ui';

interface Account extends User { weeklyGoalDays: number }

const SettingsScreen: React.FC = () => {
  const { id } = useUser();
  const { signOut, updateUser } = useAuth();
  const { colors } = useTheme();
  const unsent = waiting(useOffline());
  const leave = async () => {
    if (unsent && !(await confirm('Sign out now?', 'This phone still has training that was not sent. It will be lost. Go online first to keep it.', 'Sign out'))) return;
    signOut();
  };
  const { data, error, reload } = useApi<Account>(`/users/${id}`);
  const [form, setForm] = useState<{ fullName: string; bio: string; weeklyGoalDays: number } | null>(null);
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState<{ text: string; good: boolean } | null>(null);

  useEffect(() => {
    if (data) setForm((before) => before ?? { fullName: data.fullName, bio: data.bio ?? '', weeklyGoalDays: data.weeklyGoalDays });
  }, [data]);

  const save = async (changes: object, done: string) => {
    setMessage(null);
    try {
      const saved = await api<Account>('PATCH', `/users/${id}`, changes);
      updateUser({ fullName: saved.fullName, bio: saved.bio });
      setMessage({ text: done, good: true });
      return true;
    } catch (problem) {
      setMessage({ text: (problem as Error).message, good: false });
      return false;
    }
  };
  const remove = async () => {
    if (!(await confirm('Delete your account?', 'Your workouts, records and messages are deleted. This cannot be undone.', 'Delete account'))) return;
    try {
      await api('DELETE', `/users/${id}`);
      signOut();
    } catch (problem) {
      setMessage({ text: (problem as Error).message, good: false });
    }
  };

  return (
    <Screen back athlete="barbell" tone="chalk" title="Settings" note={data?.email}>
      <LookSettings />
      <Problem message={error} onRetry={reload} />
      {!form && !error && <Loading />}
      {message && <Text accessibilityRole="alert" color={message.good ? 'good' : 'danger'}>{message.text}</Text>}
      {form && (
        <>
          <Section title="You">
            <Card style={{ gap: 14 }}>
              <Field label="Full name" value={form.fullName} onChangeText={(fullName) => setForm({ ...form, fullName })} />
              <Field label="About you" value={form.bio} onChangeText={(bio) => setForm({ ...form, bio })} multiline maxLength={2000} placeholder="Your goal, or anything your coach should know" />
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Text style={{ flex: 1 }}>Workouts each week</Text>
                <IconButton icon="remove" label="Fewer workouts" background={colors.raised} disabled={form.weeklyGoalDays <= 1} onPress={() => setForm({ ...form, weeklyGoalDays: form.weeklyGoalDays - 1 })} />
                <Text kind="figure" style={{ width: 54, textAlign: 'center', fontSize: 34, lineHeight: 40 }}>{form.weeklyGoalDays}</Text>
                <IconButton icon="add" label="More workouts" background={colors.raised} disabled={form.weeklyGoalDays >= 7} onPress={() => setForm({ ...form, weeklyGoalDays: form.weeklyGoalDays + 1 })} />
              </View>
              <Button label="Save" onPress={() => save(form, 'Saved.')} />
            </Card>
          </Section>
          <Section title="New password">
            <Card style={{ gap: 14 }}>
              <Field label="Password" hint="8 characters or more" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoComplete="new-password" />
              <Button look="plain" label="Change password" disabled={password.length < 8} onPress={async () => { if (await save({ password }, 'Your password is changed.')) setPassword(''); }} />
            </Card>
          </Section>
        </>
      )}
      <View style={{ gap: 10 }}>
        <Button look="plain" icon="logout" label="Sign out" onPress={leave} />
        <Button look="danger" label="Delete account" onPress={remove} />
      </View>
      <Text kind="small" color="faint">Photos by Shixart1985, Nenad Stojkovic, stoermchen, Semtrio (CC BY 2.0, cropped), InfoWire.dk, rawpixel and The Lazy Artist Gallery. Exercise photos name their photographer under the exercise.</Text>
    </Screen>
  );
};

export default SettingsScreen;
