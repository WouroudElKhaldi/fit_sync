import { useIsFocused } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api, upload, type LocalFile } from '../lib/api';
import { useUser } from '../lib/auth';
import { day, sameDay } from '../lib/format';
import type { ChatMessage, Conversation, SentFile } from '../lib/types';
import { useApi } from '../lib/useApi';
import type { Props } from '../navigation';
import { FONT, useTheme } from '../theme';
import { Avatar, confirm, Empty, IconButton, Loading, Problem, Text } from '../ui';
import { Glass, Page } from '../ui/glass';
import Menu, { type MenuItem } from '../ui/Menu';
import Bubble from './Bubble';
import Composer from './Composer';
import { useLiveChat } from './useLiveChat';

const BAR = 64;
/** Written by the same person within five minutes */
const together = (a: ChatMessage | undefined, b: ChatMessage | undefined) => !!a && !!b && a.senderId === b.senderId && Math.abs(new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()) < 300_000;

const ThreadScreen: React.FC<Props<'Thread'>> = ({ navigation, route }) => {
  const { id: userId } = useUser();
  const { id, name, isGroup, photo } = route.params;
  const { colors } = useTheme();
  const { top, bottom } = useSafeAreaInsets();
  const focused = useIsFocused();
  const { data, error, reload, setData } = useApi<ChatMessage[]>(isGroup ? `/messages/conversation/${userId}/group/${id}` : `/messages/conversation/${userId}?with=${id}`);
  const chats = useApi<Conversation[]>(`/messages/conversations/${userId}`);
  const chat = chats.data?.find((c) => c.id === id);
  const [foot, setFoot] = useState(80);
  const [menu, setMenu] = useState(false);
  const [held, setHeld] = useState<ChatMessage | null>(null);
  const [problem, setProblem] = useState('');
  const target = isGroup ? { groupId: id } : { otherUserId: id };

  const add = useCallback((message: ChatMessage) => setData((all) => (all?.some((m) => m.id === message.id) ? all : [...(all ?? []), message])), [setData]);
  const markRead = useCallback(() => void api('PATCH', `/messages/read-all/${userId}`, isGroup ? { groupId: id } : { senderId: id }).catch(() => null), [isGroup, userId, id]);
  useLiveChat(
    (message) => {
      const here = isGroup ? message.groupId === id : !message.groupId && (message.senderId === id || message.receiverId === id);
      if (!here) return;
      add(message);
      if (message.senderId !== userId) markRead();
    },
    () => void reload(),
  );
  const loaded = !!data;
  useEffect(() => {
    if (loaded) markRead();
  }, [loaded, markRead]);
  const newestFirst = useMemo(() => [...(data ?? [])].reverse(), [data]);

  const post = (message: { content: string; uploadId?: string }) => api<ChatMessage>('POST', `/messages/send/${userId}`, { [isGroup ? 'groupId' : 'receiverId']: id, ...message }).then(add);
  const sendFile = async (file: LocalFile) => post({ content: '', uploadId: (await upload<SentFile>('/uploads', file)).id });
  const attempt = async (work: () => Promise<unknown>) => {
    setProblem('');
    try {
      await work();
      return true;
    } catch (failure) {
      setProblem((failure as Error).message);
      return false;
    }
  };
  const remove = (message: ChatMessage) => attempt(async () => { await api('DELETE', `/messages/${message.id}`); setData((all) => all?.filter((m) => m.id !== message.id) ?? null); });
  // A window of the phone cannot open while the menu is still there.
  const later = (work: () => Promise<unknown>) => () => setTimeout(() => void work(), 250);
  const clear = later(async () => { if (await confirm('Clear this chat?', 'The messages go away for you. The others keep them.', 'Clear')) await attempt(async () => { await api('POST', '/messages/clear', target); await reload(); }); });
  const block = later(async () => { if ((await confirm(`Block ${name}?`, 'You no longer see each other, and you cannot write to each other.', 'Block')) && (await attempt(() => api('POST', `/messages/block/${id}`)))) navigation.goBack(); });
  const open = () => (isGroup ? navigation.navigate('Group', { groupId: id }) : navigation.navigate('Profile', { userId: id }));
  const items: MenuItem[] = [
    { label: isGroup ? 'See the group' : 'See profile', icon: isGroup ? 'groups' : 'person-outline', onPress: open },
    { label: chat?.muted ? 'Turn sound on' : 'Mute', note: chat?.muted ? undefined : 'Messages still arrive, without a notification.', icon: chat?.muted ? 'notifications-none' : 'notifications-off', onPress: () => attempt(async () => { await api('POST', '/messages/mute', { ...target, on: !chat?.muted }); await chats.reload(); }) },
    { label: 'Clear chat', icon: 'cleaning-services', onPress: clear },
    ...(isGroup ? [] : [{ label: 'Block', icon: 'block' as const, danger: true, onPress: block }]),
  ];
  const status = isGroup ? (chat?.members ? `${chat.members} members` : 'Group') : chat?.isOnline ? 'Online' : '';

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
      {focused && <StatusBar style={colors.isDark ? 'light' : 'dark'} />}
      <Page over={<>
        <Glass round={BAR / 2} solid={colors.card} style={{ position: 'absolute', left: 10, right: 10, top: top + 6, height: BAR, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6 }}>
          <IconButton icon="arrow-back" label="Back" onPress={() => navigation.goBack()} />
          <Pressable accessibilityRole="button" accessibilityLabel={`${name}, open`} onPress={open} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Avatar name={name} photo={photo ?? chat?.avatar} size={42} online={chat?.isOnline} />
            <View style={{ flex: 1 }}><Text kind="strong" accessibilityRole="header" numberOfLines={1}>{name}</Text>{!!status && <Text kind="small" color={chat?.isOnline ? 'good' : 'quiet'} style={{ lineHeight: 17 }}>{status}</Text>}</View>
          </Pressable>
          {chat?.muted && <IconButton size={40} icon="notifications-off" label="Muted. Turn sound on" color={colors.quiet} onPress={() => void items[1].onPress()} />}
          <IconButton icon="more-vert" label="More" onPress={() => setMenu(true)} />
        </Glass>
        <View pointerEvents="box-none" onLayout={(e) => setFoot(e.nativeEvent.layout.height)} style={{ position: 'absolute', left: 0, right: 0, bottom: 0 }}>
          <Glass round={34} solid={colors.card} style={{ margin: 10, marginBottom: Math.max(bottom, 10), padding: 8 }}>
            <Composer label={`Message to ${name}`} placeholder="Message" max={5000} onSend={async (text) => { await post({ content: text }); return true; }} onFile={sendFile} above={problem ? <Text kind="small" color="danger" accessibilityRole="alert" style={{ paddingHorizontal: 12 }}>{problem}</Text> : undefined} />
          </Glass>
        </View>
      </>}>
        {!data ? <View style={{ flex: 1, padding: 18, paddingTop: top + BAR + 30 }}>{error ? <Problem message={error} onRetry={reload} /> : <Loading />}</View> : !data.length ? <View style={{ flex: 1, justifyContent: 'center' }}><Empty icon="waving-hand" title="Say hello" note={isGroup ? 'Everybody in the group can read it.' : undefined} /></View> : (
          <FlatList
            inverted
            data={newestFirst}
            keyExtractor={(message) => message.id}
            keyboardShouldPersistTaps="handled"
            // Upside down: the top padding is the room for the box you write in.
            contentContainerStyle={{ paddingHorizontal: 14, paddingTop: foot + 4, paddingBottom: top + BAR + 20 }}
            renderItem={({ item, index }) => {
              const own = item.senderId === userId;
              const [newer, older] = [newestFirst[index - 1], newestFirst[index + 1]];
              return (
                <View>
                  {(!older || !sameDay(older.createdAt, item.createdAt)) && <View style={{ alignSelf: 'center', marginTop: 16, marginBottom: 4, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 14, backgroundColor: colors.raised }}><Text kind="small" color="quiet" style={{ fontFamily: FONT.bold, fontSize: 12, lineHeight: 16 }}>{day(item.createdAt)}</Text></View>}
                  <Bubble message={item} own={own} group={isGroup} first={!together(older, item)} last={!together(item, newer)} onHold={own ? setHeld : undefined} />
                </View>
              );
            }}
          />
        )}
      </Page>
      <Menu open={menu} title={name} items={items} onClose={() => setMenu(false)} />
      <Menu open={!!held} onClose={() => setHeld(null)} items={held ? [{ label: 'Delete for everybody', icon: 'delete-outline', danger: true, onPress: () => remove(held) }] : []} />
    </KeyboardAvoidingView>
  );
};

export default ThreadScreen;
