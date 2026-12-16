import React, { useEffect } from 'react';
import { View } from 'react-native';
import { api } from '../lib/api';
import { useUser } from '../lib/auth';
import { day, time } from '../lib/format';
import { useApi } from '../lib/useApi';
import { useTheme } from '../theme';
import { Card, Empty, Icon, Loading, Problem, Screen, Text, type IconName } from '../ui';

interface Notice { id: string; title: string; body: string; time: string; read: boolean; type: string }
const ICONS: Record<string, IconName> = { NEW_MESSAGE: 'forum', REMINDER: 'alarm', CONNECTION_REQUEST: 'person-add', TRAINER_REQUEST: 'person-add', GROUP_INVITATION: 'groups' };

const NotificationsScreen: React.FC = () => {
  const { id } = useUser();
  const { colors } = useTheme();
  const { data, error, reload, refreshing, refresh } = useApi<Notice[]>(`/users/${id}/notifications`);
  const loaded = !!data;
  useEffect(() => {
    // Seen means read. They keep their colour until you come back.
    if (loaded) void api('POST', `/notifications/${id}/read-all`).catch(() => null);
  }, [loaded, id]);

  return (
    <Screen back athlete="curls" tone="chalk" title="News" refresh={{ refreshing, refresh }}>
      <Problem message={error} onRetry={reload} />
      {!data && !error && <Loading />}
      {data?.length === 0 && <Card><Empty icon="notifications-none" title="You're all caught up" /></Card>}
      <View style={{ gap: 10 }}>
        {data?.map((notice) => (
          <Card key={notice.id} style={{ flexDirection: 'row', gap: 14 }}>
            <Icon name={ICONS[notice.type] ?? 'notifications-none'} color={notice.read ? colors.faint : colors.primary} />
            <View style={{ flex: 1 }}>
              <Text kind="strong" color={notice.read ? 'quiet' : 'text'}>{notice.title}</Text>
              <Text color="quiet">{notice.body}</Text>
              <Text kind="small" color="faint">{day(notice.time)}, {time(notice.time)}</Text>
            </View>
          </Card>
        ))}
      </View>
    </Screen>
  );
};

export default NotificationsScreen;
