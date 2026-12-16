import { useNavigation } from '@react-navigation/native';
import React, { useEffect } from 'react';
import { View } from 'react-native';
import { api } from '../lib/api';
import { useUser } from '../lib/auth';
import { day, time } from '../lib/format';
import { useApi } from '../lib/useApi';
import { INK, TONES, useTheme, type Tone } from '../theme';
import { Card, Empty, Icon, Loading, Problem, Screen, Text, type IconName } from '../ui';

interface Notice { id: string; title: string; body: string; time: string; read: boolean; type: string; data?: { userId?: string; postId?: string; challengeId?: string } | null }
const LOOK: Record<string, [icon: IconName, tone: Tone]> = {
  NEW_MESSAGE: ['forum', 'lilac'], REMINDER: ['alarm', 'chalk'], CONNECTION_REQUEST: ['person-add', 'peach'], TRAINER_REQUEST: ['person-add', 'peach'], GROUP_INVITATION: ['groups', 'peach'],
  FOLLOW: ['person-add', 'mint'], FOLLOW_REQUEST: ['person-add', 'peach'], POST_LIKE: ['favorite', 'peach'], POST_COMMENT: ['chat-bubble', 'lilac'], CHALLENGE: ['emoji-events', 'mint'],
};

const NotificationsScreen: React.FC = () => {
  const { id } = useUser();
  const { colors } = useTheme();
  const navigation = useNavigation();
  const { data, error, reload, refreshing, refresh } = useApi<Notice[]>(`/users/${id}/notifications`);
  const loaded = !!data;
  useEffect(() => {
    // Seen means read. They keep their colour until you come back.
    if (loaded) void api('POST', `/notifications/${id}/read-all`).catch(() => null);
  }, [loaded, id]);
  /** Where a notice leads. Reminders lead nowhere. */
  const open = ({ type, data: about }: Notice) => {
    if (about?.postId) return () => navigation.navigate('Post', { postId: about.postId! });
    if (about?.challengeId) return () => navigation.navigate('Challenge', { challengeId: about.challengeId! });
    if (['CONNECTION_REQUEST', 'GROUP_INVITATION', 'FOLLOW_REQUEST'].includes(type)) return () => navigation.navigate('FindPeople');
    if (about?.userId) return () => navigation.navigate('Profile', { userId: about.userId! });
    return undefined;
  };

  return (
    <Screen back athlete="curls" tone="chalk" title="News" refresh={{ refreshing, refresh }}>
      <Problem message={error} onRetry={reload} />
      {!data && !error && <Loading />}
      {data?.length === 0 && <Card><Empty icon="notifications-none" title="You're all caught up" /></Card>}
      <View style={{ gap: 10 }}>
        {data?.map((notice) => {
          const [icon, tone] = LOOK[notice.type] ?? ['notifications-none', 'chalk'];
          return (
            <Card key={notice.id} onPress={open(notice)} label={`${notice.title}. ${notice.body}`} style={{ flexDirection: 'row', gap: 14, padding: 14 }}>
              <View style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: notice.read ? colors.raised : TONES[tone] }}><Icon name={icon} size={22} color={notice.read ? colors.quiet : INK} /></View>
              <View style={{ flex: 1 }}>
                <Text kind="strong">{notice.title}</Text>
                <Text color="quiet">{notice.body}</Text>
                <Text kind="small" color="faint">{day(notice.time)}, {time(notice.time)}</Text>
              </View>
              {!notice.read && <View accessibilityLabel="New" style={{ width: 10, height: 10, borderRadius: 5, marginTop: 6, backgroundColor: colors.primary }} />}
            </Card>
          );
        })}
      </View>
    </Screen>
  );
};

export default NotificationsScreen;
