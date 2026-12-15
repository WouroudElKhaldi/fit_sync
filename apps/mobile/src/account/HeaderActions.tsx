import { useNavigation } from '@react-navigation/native';
import React from 'react';
import { View } from 'react-native';
import { useUser } from '../lib/auth';
import { useApi } from '../lib/useApi';
import { onFloor } from '../theme';
import { IconButton } from '../ui';

const HeaderActions: React.FC = () => {
  const navigation = useNavigation();
  const { data } = useApi<{ read: boolean }[]>(`/users/${useUser().id}/notifications`);
  const unread = (data ?? []).filter((n) => !n.read).length;
  return (
    <>
      <View>
        <IconButton icon="notifications-none" label={unread ? `Notifications, ${unread} new` : 'Notifications'} color={onFloor.text} onPress={() => navigation.navigate('Notifications')} />
        {unread > 0 && <View pointerEvents="none" style={{ position: 'absolute', top: 11, right: 12, width: 11, height: 11, borderRadius: 6, backgroundColor: onFloor.bronze, borderWidth: 2, borderColor: onFloor.background }} />}
      </View>
      <IconButton icon="settings" label="Settings" color={onFloor.text} onPress={() => navigation.navigate('Settings')} />
    </>
  );
};

export default HeaderActions;
