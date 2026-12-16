import React, { useEffect, useRef, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, View, type StyleProp, type ViewStyle } from 'react-native';

interface Props { children: React.ReactNode; style?: StyleProp<ViewStyle> }
/**
 * Room for the keyboard. On most Android phones the window already gets smaller when the keyboard opens, and on some it does not.
 * So this measures how much the window gave, and adds only what is missing. Adding all of it lifts the text box twice.
 */
const AndroidRoom: React.FC<Props> = ({ children, style }) => {
  const [keyboard, setKeyboard] = useState(0);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const full = useRef({ width: 0, height: 0 });
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    // The window needs a moment to change its size. Only then we know what is missing.
    const show = Keyboard.addListener('keyboardDidShow', (e) => { clearTimeout(timer); timer = setTimeout(() => setKeyboard(e.endCoordinates.height), 80); });
    const hide = Keyboard.addListener('keyboardDidHide', () => { clearTimeout(timer); setKeyboard(0); });
    return () => {
      clearTimeout(timer);
      show.remove();
      hide.remove();
    };
  }, []);
  const missing = keyboard - (full.current.height - size.height);
  return (
    <View
      style={[{ flex: 1 }, style, { paddingBottom: keyboard && missing > 60 ? missing : 0 }]}
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        if (width !== full.current.width || height > full.current.height) full.current = { width, height };
        setSize({ width, height });
      }}
    >
      {children}
    </View>
  );
};

const KeyboardRoom: React.FC<Props> = ({ children, style }) => (Platform.OS === 'android' ? <AndroidRoom style={style}>{children}</AndroidRoom> : <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={[{ flex: 1 }, style]}>{children}</KeyboardAvoidingView>);

export default KeyboardRoom;
