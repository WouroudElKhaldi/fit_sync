import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Modal, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme';
import { Icon, Text, type IconName } from './index';
import { Shine } from './glass';
import { useCalm } from './motion';

export interface MenuItem { label: string; note?: string; icon?: IconName; danger?: boolean; onPress: () => unknown }

/** A few choices that come up from the bottom, near the thumb. */
const Menu: React.FC<{ open: boolean; title?: string; items: MenuItem[]; onClose: () => void; children?: React.ReactNode }> = ({ open, title, items, onClose, children }) => {
  const { colors } = useTheme();
  const { bottom } = useSafeAreaInsets();
  const calm = useCalm();
  const [there, setThere] = useState(open);
  const up = useRef(new Animated.Value(0)).current;
  if (open && !there) setThere(true);
  useEffect(() => {
    const move = open ? Animated.spring(up, { toValue: 1, stiffness: 210, damping: 24, mass: 0.9, useNativeDriver: true }) : Animated.timing(up, { toValue: 0, duration: calm ? 0 : 170, easing: Easing.in(Easing.quad), useNativeDriver: true });
    move.start(({ finished }) => finished && !open && setThere(false));
    return () => move.stop();
  }, [open, calm, up]);
  if (!there) return null;
  return (
    <Modal transparent visible animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <View style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Animated.View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(12,10,20,0.55)', opacity: up }}><Pressable accessibilityLabel="Close" accessibilityRole="button" onPress={onClose} style={{ flex: 1 }} /></Animated.View>
        <Animated.View accessibilityViewIsModal style={{ margin: 10, marginBottom: Math.max(bottom, 10), width: 'auto', borderRadius: 30, overflow: 'hidden', padding: 8, backgroundColor: colors.isDark ? '#26232d' : '#fbf9ff', borderWidth: 1, borderColor: colors.border, transform: [{ translateY: up.interpolate({ inputRange: [0, 1], outputRange: [calm ? 0 : 420, 0] }) }] }}>
          <Shine run={1} delay={260} strength={0.14} />
          <View style={{ alignSelf: 'center', width: 40, height: 5, borderRadius: 3, marginTop: 4, marginBottom: 8, backgroundColor: colors.border }} />
          {!!title && <Text kind="heading" accessibilityRole="header" style={{ paddingHorizontal: 14, paddingBottom: 8 }}>{title}</Text>}
          {children}
          {items.map((item) => (
            <Pressable key={item.label} accessibilityRole="button" onPress={() => { onClose(); void item.onPress(); }} style={({ pressed }) => ({ minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: pressed ? colors.raised : 'transparent' })}>
              {item.icon && <Icon name={item.icon} color={item.danger ? colors.danger : colors.text} />}
              <View style={{ flex: 1 }}>
                <Text kind="strong" color={item.danger ? 'danger' : 'text'}>{item.label}</Text>
                {!!item.note && <Text kind="small" color="quiet">{item.note}</Text>}
              </View>
            </Pressable>
          ))}
        </Animated.View>
      </View>
    </Modal>
  );
};

export default Menu;
