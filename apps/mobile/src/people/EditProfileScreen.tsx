import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { choosePhoto } from '../chat/Composer';
import { api, upload } from '../lib/api';
import { useAuth, useUser } from '../lib/auth';
import type { User } from '../lib/types';
import { useApi } from '../lib/useApi';
import { useWork } from '../lib/useWork';
import type { Props } from '../navigation';
import { Avatar, Button, Card, Field, Loading, Note, Problem, Screen } from '../ui';

const EditProfileScreen: React.FC<Props<'EditProfile'>> = ({ navigation }) => {
  const { id } = useUser();
  const { updateUser } = useAuth();
  const { data, error, reload } = useApi<User>(`/users/${id}`);
  const [form, setForm] = useState<{ fullName: string; username: string; bio: string } | null>(null);
  const [photo, setPhoto] = useState<string | null | undefined>(undefined);
  const { note, run } = useWork();
  useEffect(() => {
    if (data) setForm((before) => before ?? { fullName: data.fullName, username: data.username, bio: data.bio ?? '' });
  }, [data]);
  if (!data || !form) return <Screen back photo="equipment" title="Edit profile">{error ? <Problem message={error} onRetry={reload} /> : <Loading />}</Screen>;

  const avatar = photo === undefined ? data.avatar : photo;
  const keep = (next: string | null) => {
    setPhoto(next);
    updateUser({ avatar: next });
  };
  const newPhoto = () => run(async () => {
    const file = await choosePhoto(false, true);
    if (file) keep((await upload<{ avatar: string | null }>('/uploads/avatar', file)).avatar);
  });
  const save = async () => {
    const ok = await run(async () => {
      const saved = await api<User>('PATCH', `/users/${id}`, form);
      updateUser({ fullName: saved.fullName, username: saved.username, bio: saved.bio });
    });
    if (ok) navigation.goBack();
  };
  return (
    <Screen back photo="equipment" title="Edit profile" typing footer={<Button big label="Save" disabled={form.fullName.trim().length < 2 || form.username.trim().length < 3} onPress={save} />}>
      <Note note={note} />
      <View style={{ alignItems: 'center', gap: 12 }}>
        <Avatar name={form.fullName || '?'} photo={avatar} size={128} />
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button look="plain" icon="photo-camera" label={avatar ? 'New photo' : 'Add a photo'} onPress={newPhoto} />
          {!!avatar && <Button look="danger" label="Remove" onPress={() => run(async () => { await api('DELETE', '/uploads/avatar'); keep(null); })} />}
        </View>
      </View>
      <Card style={{ gap: 14 }}>
        <Field label="Name" value={form.fullName} maxLength={100} onChangeText={(fullName) => setForm({ ...form, fullName })} />
        <Field label="Username" value={form.username} maxLength={40} autoCapitalize="none" autoCorrect={false} onChangeText={(username) => setForm({ ...form, username })} />
        <Field label="About you" value={form.bio} maxLength={2000} multiline placeholder="What do you train for?" style={{ minHeight: 96, textAlignVertical: 'top' }} onChangeText={(bio) => setForm({ ...form, bio })} />
      </Card>
    </Screen>
  );
};

export default EditProfileScreen;
