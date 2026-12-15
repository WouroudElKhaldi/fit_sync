import { useNavigation } from '@react-navigation/native';
import React from 'react';
import { View } from 'react-native';
import { useUser } from '../lib/auth';
import { day, sameDay, time } from '../lib/format';
import type { Conversation, PendingConnection, PendingInvitation } from '../lib/types';
import { useApi } from '../lib/useApi';
import { INK, LILAC, onFloor } from '../theme';
import { Card, Empty, IconButton, Line, Loading, PersonRow, Problem, Screen, Text } from '../ui';
import { useLiveChat } from './useLiveChat';

const ChatsScreen: React.FC = () => {
  const { id } = useUser();
  const navigation = useNavigation();
  const { data, error, reload, refreshing, refresh } = useApi<Conversation[]>(`/messages/conversations/${id}`);
  const connections = useApi<PendingConnection[]>(`/messages/connections/pending/${id}`);
  const invitations = useApi<PendingInvitation[]>(`/messages/invitations/${id}`);
  useLiveChat(() => void reload(), () => void reload());
  const waiting = (connections.data?.length ?? 0) + (invitations.data?.length ?? 0);

  return (
    <Screen photo="curls" title="Chat" refresh={{ refreshing, refresh }} actions={<IconButton icon="person-add-alt" label="People" color={onFloor.text} onPress={() => navigation.navigate('People')} />}>
      {waiting > 0 && <Card onPress={() => navigation.navigate('People')} style={{ backgroundColor: LILAC, borderWidth: 0 }}><Text kind="strong" color={INK}>{waiting === 1 ? 'Someone is waiting for your answer' : `${waiting} people are waiting for your answer`}</Text></Card>}
      <Problem message={error} onRetry={reload} />
      {!data && !error && <Loading />}
      {data && (
        <Card style={{ paddingVertical: 8 }}>
          {data.map((chat, i) => (
            <View key={chat.id}>
              {i > 0 && <Line />}
              <PersonRow name={chat.name} note={chat.lastMessage} online={chat.isOnline} onPress={() => navigation.navigate('Thread', { id: chat.id, name: chat.name, isGroup: chat.isGroup })}>
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <Text kind="small" color="quiet">{sameDay(chat.rawTime, new Date()) ? time(chat.rawTime) : day(chat.rawTime)}</Text>
                  {chat.unreadCount > 0 && <View accessibilityLabel={`${chat.unreadCount} new`} style={{ minWidth: 22, height: 22, paddingHorizontal: 6, borderRadius: 11, backgroundColor: LILAC, alignItems: 'center', justifyContent: 'center' }}><Text kind="small" color={INK} style={{ fontSize: 13, lineHeight: 17 }}>{chat.unreadCount}</Text></View>}
                </View>
              </PersonRow>
            </View>
          ))}
          {!data.length && <Empty icon="forum" title="No chats yet" note="Your coach and the people you connect with show up here." action={{ label: 'Find people', onPress: () => navigation.navigate('People') }} />}
        </Card>
      )}
    </Screen>
  );
};

export default ChatsScreen;
