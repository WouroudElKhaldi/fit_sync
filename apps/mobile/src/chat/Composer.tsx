import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import React, { useRef, useState } from 'react';
import { ActivityIndicator, Keyboard, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import type { LocalFile } from '../lib/api';
import { FONT, useTheme } from '../theme';
import { IconButton, Text } from '../ui';
import Menu from '../ui/Menu';
import { EMOJI } from '@fitsync/shared-types';

const fromPhoto = (a: ImagePicker.ImagePickerAsset): LocalFile => ({ uri: a.uri, name: a.fileName ?? `photo.${a.uri.split('.').pop()?.slice(0, 4) ?? 'jpg'}`, type: a.mimeType, file: a.file });
export async function choosePhoto(camera = false, square = false): Promise<LocalFile | null> {
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.8, ...(square && { allowsEditing: true, aspect: [1, 1] }) };
  if (camera && !(await ImagePicker.requestCameraPermissionsAsync()).granted) throw new Error('Allow the camera in the settings of your phone first.');
  const result = camera ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
  return result.canceled ? null : fromPhoto(result.assets[0]);
}
async function chooseFile(): Promise<LocalFile | null> {
  const result = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true });
  if (result.canceled) return null;
  const a = result.assets[0];
  return { uri: a.uri, name: a.name, type: a.mimeType, file: a.file };
}

interface ComposerProps { label: string; placeholder: string; max: number; onSend: (text: string) => Promise<boolean>; /** With it there is a paperclip */ onFile?: (file: LocalFile) => Promise<unknown>; above?: React.ReactNode }
/** Where you write: text, emojis, and in a chat also photos and files. */
const Composer: React.FC<ComposerProps> = ({ label, placeholder, max, onSend, onFile, above }) => {
  const { colors } = useTheme();
  const [text, setText] = useState('');
  const [emoji, setEmoji] = useState(false);
  const [group, setGroup] = useState(0);
  const [attach, setAttach] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);
  const place = useRef(0);

  const work = async (todo: () => Promise<unknown>) => {
    setBusy(true);
    setProblem('');
    try {
      await todo();
    } catch (error) {
      setProblem((error as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const send = () => {
    const content = text.trim();
    if (content && !busy) void work(async () => { if (await onSend(content)) { setText(''); place.current = 0; } });
  };
  // The menu has to be away before the phone opens its own window.
  const pick = (choose: () => Promise<LocalFile | null>) => () => setTimeout(() => void work(async () => { const file = await choose(); if (file) await onFile!(file); }), Platform.OS === 'web' ? 0 : 320);
  const add = (one: string) => {
    const at = Math.min(place.current, text.length);
    setText(text.slice(0, at) + one + text.slice(at));
    place.current = at + one.length;
  };

  return (
    <View style={{ gap: 6 }}>
      {above}
      {!!problem && <Text kind="small" color="danger" accessibilityRole="alert" style={{ paddingHorizontal: 10 }}>{problem}</Text>}
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 4 }}>
        {onFile && <IconButton size={46} icon="add" label="Send a photo or file" disabled={busy} onPress={() => setAttach(true)} />}
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'flex-end', borderRadius: 24, backgroundColor: colors.raised }}>
          <TextInput ref={input} accessibilityLabel={label} placeholder={placeholder} placeholderTextColor={colors.faint} value={text} onChangeText={setText} onSelectionChange={(e) => { place.current = e.nativeEvent.selection.end; }} onFocus={() => Platform.OS !== 'web' && setEmoji(false)} multiline maxLength={max} submitBehavior={Platform.OS === 'web' ? 'submit' : 'newline'} onSubmitEditing={Platform.OS === 'web' ? send : undefined} style={[{ flex: 1, minHeight: 46, maxHeight: 130, paddingLeft: 16, paddingVertical: 11, color: colors.text, fontFamily: FONT.regular, fontSize: 16 }, Platform.OS === 'web' && ({ outlineStyle: 'none' } as object)]} />
          <IconButton size={46} icon={emoji ? 'keyboard' : 'mood'} label={emoji ? 'Keyboard' : 'Emojis'} color={colors.quiet} onPress={() => { if (emoji) input.current?.focus(); else Keyboard.dismiss(); setEmoji(!emoji); }} />
        </View>
        {busy ? <View style={{ width: 46, height: 46, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color={colors.primary} /></View> : <IconButton size={46} icon="arrow-upward" label="Send" color={colors.onFill} background={colors.fill} disabled={!text.trim()} onPress={send} />}
      </View>
      {emoji && (
        <View style={{ height: 250 }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 4 }}>
            {EMOJI.map(([name], i) => <Pressable key={name} accessibilityRole="tab" accessibilityState={{ selected: i === group }} onPress={() => setGroup(i)} style={{ minHeight: 40, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 20, backgroundColor: i === group ? colors.raised : 'transparent' }}><Text kind="small" color={i === group ? 'text' : 'quiet'} style={{ fontFamily: FONT.bold }}>{name}</Text></Pressable>)}
          </ScrollView>
          <ScrollView keyboardShouldPersistTaps="always" contentContainerStyle={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {EMOJI[group][1].split(' ').map((one) => <Pressable key={one} accessibilityRole="button" accessibilityLabel={one} onPress={() => add(one)} style={({ pressed }) => ({ width: '12.5%', height: 46, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 1.3 : 1 }] })}><Text allowFontScaling={false} style={{ fontSize: 27, lineHeight: 36, fontFamily: undefined }}>{one}</Text></Pressable>)}
          </ScrollView>
        </View>
      )}
      {onFile && <Menu open={attach} title="Send" onClose={() => setAttach(false)} items={[{ label: 'Photo', icon: 'photo-library', onPress: pick(() => choosePhoto()) }, ...(Platform.OS === 'web' ? [] : [{ label: 'Take a photo', icon: 'photo-camera' as const, onPress: pick(() => choosePhoto(true)) }]), { label: 'File', note: 'PDF, Word, Excel, text, audio or video, up to 15 MB', icon: 'attach-file', onPress: pick(chooseFile) }]} />}
      {!onFile && text.length > max - 100 && <Text kind="small" color="quiet" style={{ textAlign: 'right' }}>{max - text.length}</Text>}
    </View>
  );
};

export default Composer;
