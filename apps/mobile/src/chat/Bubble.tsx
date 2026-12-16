import { useNavigation } from '@react-navigation/native';
import { Image } from 'expo-image';
import React, { memo, useState } from 'react';
import { Linking, Modal, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { mediaUrl } from '../lib/api';
import { time } from '../lib/format';
import type { ChatMessage } from '../lib/types';
import { INK, TONES, useTheme } from '../theme';
import { Avatar, Icon, IconButton, Text } from '../ui';
import { onlyEmoji } from '@fitsync/shared-types';

const size = (bytes: number) => (bytes >= 1_000_000 ? `${(bytes / 1_000_000).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1000))} KB`);
export interface Place { own: boolean; /** First and last of a row of messages by one person */ first: boolean; last: boolean; group?: boolean }

/** One message. Several in a row by one person hang together. */
const Bubble: React.FC<Place & { message: ChatMessage; onHold?: (message: ChatMessage) => void }> = ({ message, own, first, last, group, onHold }) => {
  const navigation = useNavigation();
  const { colors, glass } = useTheme();
  const { top } = useSafeAreaInsets();
  const [big, setBig] = useState(false);
  const { upload, workoutPlan, content, sender } = message;
  const photo = upload?.type.startsWith('image/');
  const front = own ? INK : colors.text;
  const bare = !upload && !workoutPlan && onlyEmoji(content);
  const uri = upload ? mediaUrl(`/files/${upload.file}`) : '';
  const hold = onHold && (() => onHold(message));
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8, marginTop: first ? 12 : 3, justifyContent: own ? 'flex-end' : 'flex-start' }}>
      {group && !own && (last ? <Pressable accessibilityRole="button" accessibilityLabel={`${sender.fullName}, open profile`} onPress={() => navigation.navigate('Profile', { userId: message.senderId })}><Avatar name={sender.fullName} photo={sender.avatar} size={32} /></Pressable> : <View style={{ width: 32 }} />)}
      <View style={{ maxWidth: '80%', alignItems: own ? 'flex-end' : 'flex-start' }}>
        {group && !own && first && <Text kind="small" color="quiet" style={{ marginLeft: 12, marginBottom: 2 }}>{sender.fullName.split(' ')[0]}</Text>}
        <Pressable accessibilityLabel={content || upload?.name} accessibilityHint={hold && 'Hold to delete'} onLongPress={hold} delayLongPress={350} style={bare ? undefined : { borderRadius: 22, ...(own ? { borderBottomRightRadius: last ? 6 : 22 } : { borderBottomLeftRadius: last ? 6 : 22 }), overflow: 'hidden', backgroundColor: own ? TONES.lilac : colors.card, ...(!own && (glass || !colors.isDark) && { borderWidth: 1, borderColor: colors.border }) }}>
          {photo && <Pressable accessibilityRole="imagebutton" accessibilityLabel="Photo, open" onPress={() => setBig(true)} onLongPress={hold}><Image source={{ uri }} contentFit="cover" transition={180} style={{ width: 240, height: 260 }} /></Pressable>}
          {upload && !photo && (
            <Pressable accessibilityRole="link" accessibilityLabel={`${upload.name}, open`} onPress={() => void Linking.openURL(uri)} onLongPress={hold} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, paddingRight: 16, minWidth: 210 }}>
              <View style={{ width: 46, height: 46, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: own ? 'rgba(31,26,43,0.12)' : colors.raised }}><Icon name={upload.type.startsWith('video/') ? 'movie' : upload.type.startsWith('audio/') ? 'audiotrack' : upload.type === 'application/pdf' ? 'picture-as-pdf' : 'insert-drive-file'} color={front} /></View>
              <View style={{ flexShrink: 1 }}><Text kind="strong" color={front} numberOfLines={2}>{upload.name}</Text><Text kind="small" color={own ? 'rgba(31,26,43,0.72)' : 'quiet'}>{size(upload.size)}</Text></View>
            </Pressable>
          )}
          {workoutPlan && (
            <Pressable accessibilityRole="button" accessibilityLabel={`${workoutPlan.title}, open workout`} onPress={() => navigation.navigate('Workout', { planId: workoutPlan.id })} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12 }}>
              <Icon name="fitness-center" color={front} /><Text kind="strong" color={front} style={{ flexShrink: 1 }}>{workoutPlan.title}</Text><Icon name="chevron-right" color={front} />
            </Pressable>
          )}
          {!!content && <Text color={front} style={bare ? { fontSize: 52, lineHeight: 64, fontFamily: undefined } : { paddingHorizontal: 15, paddingVertical: 10 }}>{content}</Text>}
        </Pressable>
        {last && <Text kind="small" color="faint" style={{ fontSize: 12, lineHeight: 16, marginTop: 3, marginHorizontal: 8 }}>{time(message.createdAt)}</Text>}
      </View>
      {big && (
        <Modal visible transparent animationType="fade" onRequestClose={() => setBig(false)}>
          <Pressable accessibilityLabel="Close the photo" onPress={() => setBig(false)} style={{ flex: 1, backgroundColor: 'rgba(10,8,16,0.96)' }}><Image source={{ uri }} contentFit="contain" style={{ flex: 1 }} /></Pressable>
          <View style={{ position: 'absolute', top: top + 8, right: 10 }}><IconButton icon="close" label="Close" color="#ffffff" background="rgba(255,255,255,0.16)" onPress={() => setBig(false)} /></View>
        </Modal>
      )}
    </View>
  );
};

export default memo(Bubble);
