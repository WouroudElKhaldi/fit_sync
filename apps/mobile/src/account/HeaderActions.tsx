import { useNavigation } from '@react-navigation/native';
import React from 'react';
import { Pressable, View } from 'react-native';
import { useUser } from '../lib/auth';
import { useApi } from '../lib/useApi';
import { INK, LILAC } from '../theme';
import { Avatar, IconButton } from '../ui';

export const NewsButton: React.FC = () => {
  const navigation = useNavigation();
  const { data } = useApi<{ read: boolean }[]>(`/users/${useUser().id}/notifications`);
  const unread = (data ?? []).filter((n) => !n.read).length;
  return (
    <View>
      <IconButton icon="notifications-none" label={unread ? `Notifications, ${unread} new` : 'Notifications'} color={INK} onPress={() => navigation.navigate('Notifications')} />
      {unread > 0 && <View pointerEvents="none" style={{ position: 'absolute', top: 11, right: 12, width: 11, height: 11, borderRadius: 6, backgroundColor: '#d8345f', borderWidth: 2, borderColor: LILAC }} />}
    </View>
  );
};

/** Settings are behind your own profile. */
const HeaderActions: React.FC = () => {
  const navigation = useNavigation();
  const { id, fullName, avatar } = useUser();
  return (
    <>
      <NewsButton />
      <Pressable accessibilityRole="button" accessibilityLabel="Your profile" hitSlop={6} onPress={() => navigation.navigate('Profile', { userId: id })} style={({ pressed }) => ({ width: 48, height: 48, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.94 : 1 }] })}>
        <View style={{ borderRadius: 24, borderWidth: 2, borderColor: INK }}><Avatar name={fullName} photo={avatar} size={36} /></View>
      </Pressable>
    </>
  );
};

export default HeaderActions;
