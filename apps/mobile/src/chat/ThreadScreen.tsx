import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useMemo, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '../lib/api';
import { useUser } from '../lib/auth';
import { day, sameDay, time } from '../lib/format';
import type { ChatMessage } from '../lib/types';
import { useApi } from '../lib/useApi';
import type { Props } from '../navigation';
import { FONT, onFloor, useTheme } from '../theme';
import { Avatar, confirm, Empty, Floor, Icon, IconButton, Loading, Problem, Text } from '../ui';
import { useLiveChat } from './useLiveChat';

const ThreadScreen: React.FC<Props<'Thread'>> = ({ navigation, route }) => {
  const { id: userId } = useUser();
  const { id, name, isGroup } = route.params;
  const { colors } = useTheme();
  const { top, bottom } = useSafeAreaInsets();
  const { data, error, reload, setData } = useApi<ChatMessage[]>(isGroup ? `/messages/conversation/${userId}/group/${id}` : `/messages/conversation/${userId}?with=${id}`);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState('');

  const add = useCallback((message: ChatMessage) => setData((all) => (all?.some((m) => m.id === message.id) ? all : [...(all ?? []), message])), [setData]);
  const markRead = useCallback(() => {
    if (!isGroup) void api('PATCH', `/messages/read-all/${userId}`, { senderId: id }).catch(() => null);
  }, [isGroup, userId, id]);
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
  React.useEffect(() => {
    if (loaded) markRead();
  }, [loaded, markRead]);
  const newestFirst = useMemo(() => [...(data ?? [])].reverse(), [data]);

  const send = async () => {
    const content = text.trim();
    if (!content || sending) return;
    setSending(true);
    setProblem('');
    try {
      add(await api<ChatMessage>('POST', `/messages/send/${userId}`, { [isGroup ? 'groupId' : 'receiverId']: id, content }));
      setText('');
    } catch (failure) {
      setProblem((failure as Error).message);
    } finally {
      setSending(false);
    }
  };
  const block = async () => {
    if (!(await confirm(`Block ${name}?`, 'You can no longer write to each other.', 'Block'))) return;
    try {
      await api('POST', `/messages/block/${id}`);
      navigation.goBack();
    } catch (failure) {
      setProblem((failure as Error).message);
    }
  };

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: colors.background }}>
      <StatusBar style="light" />
      <Floor style={{ paddingTop: top + 8, paddingBottom: 12, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <IconButton icon="arrow-back" label="Back" color={onFloor.text} onPress={() => navigation.goBack()} />
        <Avatar name={name} size={42} />
        <Text kind="heading" color={onFloor.text} numberOfLines={1} style={{ flex: 1 }}>{name}</Text>
        {!isGroup && <IconButton icon="block" label="Block" color={onFloor.quiet} onPress={() => void block()} />}
      </Floor>
      {!data ? <View style={{ flex: 1, padding: 18 }}>{error ? <Problem message={error} onRetry={reload} /> : <Loading />}</View> : !data.length ? <View style={{ flex: 1, justifyContent: 'center' }}><Empty icon="waving-hand" title="Say hello" /></View> : (
        <FlatList
          inverted
          data={newestFirst}
          keyExtractor={(message) => message.id}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ padding: 16, gap: 10 }}
          renderItem={({ item, index }) => {
            const own = item.senderId === userId;
            const older = newestFirst[index + 1];
            return (
              <View>
                {(!older || !sameDay(older.createdAt, item.createdAt)) && <Text kind="small" color="quiet" style={{ textAlign: 'center', marginVertical: 10 }}>{day(item.createdAt)}</Text>}
                <View style={{ alignSelf: own ? 'flex-end' : 'flex-start', maxWidth: '82%' }}>
                  {isGroup && !own && <Text kind="small" color="quiet">{item.sender.fullName}</Text>}
                  <View style={{ borderRadius: 18, paddingHorizontal: 15, paddingVertical: 10, backgroundColor: own ? colors.primary : colors.card }}>
                    <Text color={own ? colors.onPrimary : colors.text}>{item.content}</Text>
                    {item.workoutPlan && (
                      <Pressable accessibilityRole="button" onPress={() => navigation.navigate('Workout', { planId: item.workoutPlan!.id })} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 }}>
                        <Icon name="assignment" color={own ? colors.onPrimary : colors.primary} />
                        <Text kind="strong" color={own ? colors.onPrimary : colors.text}>{item.workoutPlan.title}</Text>
                      </Pressable>
                    )}
                  </View>
                  <Text kind="small" color="faint" style={{ textAlign: own ? 'right' : 'left', fontSize: 12 }}>{time(item.createdAt)}</Text>
                </View>
              </View>
            );
          }}
        />
      )}
      <View style={{ padding: 10, paddingBottom: Math.max(bottom, 10), gap: 6, borderTopWidth: 1, borderColor: colors.border }}>
        {!!problem && <Text kind="small" color="danger" accessibilityRole="alert">{problem}</Text>}
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
          <TextInput accessibilityLabel={`Message to ${name}`} placeholder="Write a message" placeholderTextColor={colors.faint} value={text} onChangeText={setText} multiline maxLength={5000} submitBehavior={Platform.OS === 'web' ? 'submit' : 'newline'} onSubmitEditing={Platform.OS === 'web' ? send : undefined} style={{ flex: 1, minHeight: 50, maxHeight: 130, borderRadius: 25, paddingHorizontal: 18, paddingVertical: 13, backgroundColor: colors.card, color: colors.text, fontFamily: FONT.regular, fontSize: 16 }} />
          <IconButton size={50} icon="send" label="Send" color={colors.onPrimary} background={colors.primary} disabled={!text.trim() || sending} onPress={() => void send()} />
        </View>
      </View>
    </KeyboardAvoidingView>
  );
};

export default ThreadScreen;
