import { useNavigation } from '@react-navigation/native';
import React, { useState } from 'react';
import { View } from 'react-native';
import { useUser } from '../lib/auth';
import { day, sameDay, time } from '../lib/format';
import type { Conversation } from '../lib/types';
import { useApi } from '../lib/useApi';
import { FONT, INK, LILAC, useTheme } from '../theme';
import { Button, Card, Empty, Field, Icon, Line, Loading, PersonRow, Problem, Text } from '../ui';
import { useLiveChat } from './useLiveChat';

const when = (moment: string) => (new Date(moment).getTime() < 86_400_000 ? '' : sameDay(moment, new Date()) ? time(moment) : day(moment));

const Chats: React.FC = () => {
  const { id } = useUser();
  const { colors } = useTheme();
  const navigation = useNavigation();
  const { data, error, reload } = useApi<Conversation[]>(`/messages/conversations/${id}`);
  const [text, setText] = useState('');
  useLiveChat(() => void reload(), () => void reload());
  const shown = data?.filter((c) => c.name.toLowerCase().includes(text.trim().toLowerCase()));
  return (
    <View style={{ gap: 16 }}>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button icon="edit" label="New chat" onPress={() => navigation.navigate('NewChat')} style={{ flex: 1 }} />
        <Button look="plain" icon="group-add" label="New group" onPress={() => navigation.navigate('NewChat', { group: true })} style={{ flex: 1 }} />
      </View>
      {(data?.length ?? 0) > 7 && <Field label="Find a chat" value={text} onChangeText={setText} />}
      <Problem message={error} onRetry={reload} />
      {!data && !error && <Loading />}
      {shown && (
        <Card style={{ paddingVertical: 8 }}>
          {shown.map((chat, i) => {
            const fresh = chat.unreadCount > 0;
            return (
              <View key={chat.id}>
                {i > 0 && <Line />}
                <PersonRow name={chat.name} photo={chat.avatar} online={chat.isOnline} note={chat.hasMessages ? `${chat.mine ? 'You: ' : ''}${chat.lastMessage}` : chat.isGroup ? 'New group' : 'Say hello'} onPress={() => navigation.navigate('Thread', { id: chat.id, name: chat.name, isGroup: chat.isGroup, photo: chat.avatar })}>
                  <View style={{ alignItems: 'flex-end', gap: 4 }}>
                    <Text kind="small" color={fresh && !chat.muted ? 'primary' : 'quiet'} style={fresh && { fontFamily: FONT.bold }}>{when(chat.rawTime)}</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 22 }}>
                      {chat.isGroup && <Icon name="groups" size={18} color={colors.faint} />}
                      {chat.muted && <View accessibilityLabel="Muted"><Icon name="notifications-off" size={18} color={colors.faint} /></View>}
                      {fresh && <View accessibilityLabel={`${chat.unreadCount} new`} style={{ minWidth: 22, height: 22, paddingHorizontal: 6, borderRadius: 11, backgroundColor: chat.muted ? colors.raised : LILAC, alignItems: 'center', justifyContent: 'center' }}><Text kind="small" color={chat.muted ? 'quiet' : INK} style={{ fontSize: 13, lineHeight: 17, fontFamily: FONT.bold }}>{chat.unreadCount}</Text></View>}
                    </View>
                  </View>
                </PersonRow>
              </View>
            );
          })}
          {!shown.length && <Empty icon="forum" title={text ? 'No chat with this name' : 'No chats yet'} note={text ? undefined : 'Write to your coach or to somebody you follow.'} />}
        </Card>
      )}
    </View>
  );
};

export default Chats;
