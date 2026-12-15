import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useState } from 'react';
import { ActivityIndicator, Alert, Image, KeyboardAvoidingView, Platform, Pressable, RefreshControl, ScrollView, Text as RNText, TextInput, View, type StyleProp, type TextInputProps, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { initials } from '../lib/format';
import { FONT, INK, LILAC, onFloor, useTheme, type Colors } from '../theme';

export type IconName = React.ComponentProps<typeof MaterialIcons>['name'];
export const PHOTOS = {
  curls: require('../../assets/photos/curls.jpg'),
  rack: require('../../assets/photos/rack.jpg'),
  deadlift: require('../../assets/photos/deadlift.jpg'),
  squat: require('../../assets/photos/squat.jpg'),
} as const;
const FLOOR = require('../../assets/floor.png');
const FILL = { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' } as const;

// ─── Text ────────────────────────────────────────────────
const KINDS: Record<string, TextStyle> = {
  body: { fontFamily: FONT.regular, fontSize: 16, lineHeight: 23 },
  small: { fontFamily: FONT.regular, fontSize: 14, lineHeight: 20 },
  strong: { fontFamily: FONT.bold, fontSize: 16, lineHeight: 22 },
  heading: { fontFamily: FONT.bold, fontSize: 19, lineHeight: 25 },
  wall: { fontFamily: FONT.wall, fontSize: 46, lineHeight: 45, textTransform: 'uppercase', letterSpacing: -0.5 },
  figure: { fontFamily: FONT.wall, fontSize: 50, lineHeight: 50, letterSpacing: -0.5 },
};
interface Props extends TextProps { kind?: keyof typeof KINDS; color?: keyof Colors | (string & {}) }
export const Text: React.FC<Props> = ({ kind = 'body', color = 'text', style, ...rest }) => {
  const { colors } = useTheme();
  const value = (colors as unknown as Record<string, string>)[color] ?? color;
  return <RNText {...rest} maxFontSizeMultiplier={1.4} style={[KINDS[kind], { color: value }, style]} />;
};
export const Icon: React.FC<{ name: IconName; size?: number; color?: string }> = ({ name, size = 24, color }) => {
  const { colors } = useTheme();
  // An icon never speaks for itself: the button or row around it has the words.
  return <MaterialIcons name={name} size={size} color={color ?? colors.text} aria-hidden accessibilityElementsHidden importantForAccessibility="no" />;
};

// ─── Buttons ─────────────────────────────────────────────
interface ButtonProps { label: string; onPress: () => unknown; icon?: IconName; look?: 'primary' | 'plain' | 'ink' | 'danger'; disabled?: boolean; style?: StyleProp<ViewStyle>; big?: boolean }
/** While its work runs, the button waits and cannot be pressed twice. */
export const Button: React.FC<ButtonProps> = ({ label, onPress, icon, look = 'primary', disabled, style, big }) => {
  const { colors } = useTheme();
  const [busy, setBusy] = useState(false);
  const [back, front] = { primary: [colors.primary, colors.onPrimary], plain: [colors.raised, colors.text], ink: [INK, '#ffffff'], danger: ['transparent', colors.danger] }[look];
  const press = async () => {
    setBusy(true);
    try {
      await onPress();
    } finally {
      setBusy(false);
    }
  };
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: disabled || busy, busy }} disabled={disabled || busy} onPress={press} style={({ pressed }) => [{ minHeight: big ? 58 : 48, paddingHorizontal: 18, borderRadius: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: back, opacity: disabled ? 0.45 : pressed ? 0.8 : 1 }, look === 'danger' && { borderWidth: 1, borderColor: colors.border }, style]}>
      {busy ? <ActivityIndicator color={front} /> : icon && <Icon name={icon} size={22} color={front} />}
      <Text kind="strong" color={front} style={big && { fontSize: 18 }}>{label}</Text>
    </Pressable>
  );
};
export const IconButton: React.FC<{ icon: IconName; label: string; onPress: () => void; color?: string; background?: string; size?: number; disabled?: boolean }> = ({ icon, label, onPress, color, background, size = 48, disabled }) => (
  <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress} hitSlop={6} style={({ pressed }) => ({ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: background, opacity: disabled ? 0.35 : pressed ? 0.6 : 1 })}>
    <Icon name={icon} color={color} />
  </Pressable>
);

// ─── Boxes and rows ──────────────────────────────────────
export const Card: React.FC<{ children: React.ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void }> = ({ children, style, onPress }) => {
  const { colors } = useTheme();
  const look: ViewStyle = { backgroundColor: colors.card, borderRadius: 20, padding: 18, ...(!colors.isDark && { borderWidth: 1, borderColor: colors.border }) };
  if (!onPress) return <View style={[look, style]}>{children}</View>;
  return <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [look, pressed && { opacity: 0.8 }, style]}>{children}</Pressable>;
};
export const Section: React.FC<{ title: string; action?: { label: string; onPress: () => void }; children: React.ReactNode }> = ({ title, action, children }) => (
  <View style={{ gap: 10 }}>
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
      <Text kind="heading" accessibilityRole="header">{title}</Text>
      {action && <Pressable accessibilityRole="button" hitSlop={12} onPress={action.onPress}><Text kind="small" color="primary" style={{ fontFamily: FONT.bold }}>{action.label}</Text></Pressable>}
    </View>
    {children}
  </View>
);
const FACES = [LILAC, '#f3cf9c', '#b9e3cd', '#f5bfcb', '#bcd7f5'];
export const Avatar: React.FC<{ name: string; size?: number; online?: boolean }> = ({ name, size = 46, online }) => {
  const { colors } = useTheme();
  const face = FACES[[...name].reduce((hash, c) => (hash * 31 + c.charCodeAt(0)) % 9973, 7) % FACES.length];
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: face, alignItems: 'center', justifyContent: 'center' }}>
      <RNText allowFontScaling={false} style={{ fontFamily: FONT.bold, fontSize: size * 0.34, color: INK }}>{initials(name)}</RNText>
      {online && <View accessibilityLabel="Online" style={{ position: 'absolute', right: 0, bottom: 0, width: 14, height: 14, borderRadius: 7, backgroundColor: '#4fc08a', borderWidth: 2, borderColor: colors.card }} />}
    </View>
  );
};
export const PersonRow: React.FC<{ name: string; note?: string | null; online?: boolean; onPress?: () => void; children?: React.ReactNode }> = ({ name, note, online, onPress, children }) => {
  const look: ViewStyle = { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60 };
  const content = (
    <>
      <Avatar name={name} online={online} />
      <View style={{ flex: 1 }}>
        <Text kind="strong" numberOfLines={1}>{name}</Text>
        {!!note && <Text kind="small" color="quiet" numberOfLines={2}>{note}</Text>}
      </View>
      {children ?? (onPress && <Icon name="chevron-right" />)}
    </>
  );
  if (!onPress) return <View style={look}>{content}</View>;
  return <Pressable accessibilityRole="button" accessibilityLabel={[name, note].filter(Boolean).join(', ')} onPress={onPress} style={({ pressed }) => [look, { opacity: pressed ? 0.7 : 1 }]}>{content}</Pressable>;
};
export const Pill: React.FC<{ label: string; tone?: 'plain' | 'good' | 'wait' }> = ({ label, tone = 'plain' }) => {
  const { colors } = useTheme();
  return <View style={{ alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20, backgroundColor: colors.raised }}><Text kind="small" color={{ plain: colors.text, good: colors.good, wait: colors.bronze }[tone]} style={{ fontFamily: FONT.bold, fontSize: 13, lineHeight: 17 }}>{label}</Text></View>;
};
export const Line = () => {
  const { colors } = useTheme();
  return <View style={{ height: 1, backgroundColor: colors.border }} />;
};

// ─── Form ────────────────────────────────────────────────
export const Field: React.FC<TextInputProps & { label: string; hint?: string }> = ({ label, hint, style, ...input }) => {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <Text kind="small" style={{ fontFamily: FONT.medium }}>{label}</Text>
      <TextInput accessibilityLabel={label} placeholderTextColor={colors.faint} {...input} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} style={[{ minHeight: 52, borderRadius: 14, borderWidth: 1.5, borderColor: focused ? colors.primary : colors.border, backgroundColor: colors.card, color: colors.text, paddingHorizontal: 14, paddingVertical: 12, fontFamily: FONT.regular, fontSize: 16 }, style]} />
      {!!hint && <Text kind="small" color="quiet">{hint}</Text>}
    </View>
  );
};
export const Choice: React.FC<{ options: { value: string; label: string }[]; value: string; onChange: (value: string) => void }> = ({ options, value, onChange }) => {
  const { colors } = useTheme();
  return (
    <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', gap: 8 }}>
      {options.map((option) => {
        const on = option.value === value;
        return <Pressable key={option.value} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => onChange(option.value)} style={{ flex: 1, minHeight: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? colors.primary : colors.raised }}><Text kind="strong" color={on ? colors.onPrimary : colors.text}>{option.label}</Text></Pressable>;
      })}
    </View>
  );
};

const STAR = '#d69440';
export const Stars: React.FC<{ value: number }> = ({ value }) => (
  <View accessible accessibilityLabel={`${value} of 5 stars`} style={{ flexDirection: 'row' }}>
    {[1, 2, 3, 4, 5].map((star) => <Icon key={star} name={star <= value ? 'star' : 'star-border'} size={20} color={STAR} />)}
  </View>
);
export const StarPicker: React.FC<{ value: number; onChange: (value: number) => void }> = ({ value, onChange }) => (
  <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', justifyContent: 'space-between', maxWidth: 290 }}>
    {[1, 2, 3, 4, 5].map((star) => (
      <Pressable key={star} accessibilityRole="radio" accessibilityState={{ checked: star === value }} accessibilityLabel={star === 1 ? '1 star' : `${star} stars`} onPress={() => onChange(star)} style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={star <= value ? 'star' : 'star-border'} size={38} color={STAR} />
      </Pressable>
    ))}
  </View>
);

// ─── States ──────────────────────────────────────────────
export const Loading = () => {
  const { colors } = useTheme();
  return <View accessibilityLabel="Loading" style={{ padding: 48, alignItems: 'center' }}><ActivityIndicator size="large" color={colors.primary} /></View>;
};
export const Empty: React.FC<{ icon: IconName; title: string; note?: string; action?: { label: string; onPress: () => void } }> = ({ icon, title, note, action }) => {
  const { colors } = useTheme();
  return (
    <View style={{ alignItems: 'center', paddingVertical: 28, paddingHorizontal: 20, gap: 6 }}>
      <View style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: colors.raised, alignItems: 'center', justifyContent: 'center', marginBottom: 6 }}><Icon name={icon} size={28} color={colors.primary} /></View>
      <Text kind="strong" style={{ textAlign: 'center' }}>{title}</Text>
      {!!note && <Text kind="small" color="quiet" style={{ textAlign: 'center' }}>{note}</Text>}
      {action && <Button label={action.label} onPress={action.onPress} style={{ marginTop: 10 }} />}
    </View>
  );
};
export const Problem: React.FC<{ message: string | null; onRetry?: () => unknown }> = ({ message, onRetry }) =>
  message ? <Card style={{ gap: 12 }}><Text accessibilityRole="alert" color="danger">{message}</Text>{onRetry && <Button look="plain" label="Try again" onPress={onRetry} />}</Card> : null;

/** Yes or no, before something that cannot be undone. */
export const confirm = (title: string, message: string, yes: string) =>
  new Promise<boolean>((answer) => {
    if (Platform.OS === 'web') return answer(globalThis.confirm(`${title}\n\n${message}`));
    Alert.alert(title, message, [{ text: 'Cancel', style: 'cancel', onPress: () => answer(false) }, { text: yes, style: 'destructive', onPress: () => answer(true) }], { onDismiss: () => answer(false) });
  });

// ─── Screens ─────────────────────────────────────────────
export const Floor: React.FC<{ children?: React.ReactNode; style?: StyleProp<ViewStyle>; photo?: keyof typeof PHOTOS }> = ({ children, style, photo }) => (
  <View style={[{ backgroundColor: onFloor.background, overflow: 'hidden' }, style]}>
    <Image source={FLOOR} resizeMode="repeat" style={FILL} />
    {photo && (
      <>
        <Image source={PHOTOS[photo]} resizeMode="cover" style={FILL} />
        <LinearGradient colors={['rgba(27,26,30,0.35)', 'rgba(27,26,30,0.3)', 'rgba(27,26,30,0.96)']} locations={[0, 0.35, 1]} style={FILL} />
      </>
    )}
    {children}
  </View>
);

interface ScreenProps {
  title: string;
  note?: string;
  photo?: keyof typeof PHOTOS;
  /** A tall picture for the main screens, a low one everywhere else */
  tall?: boolean;
  back?: boolean;
  actions?: React.ReactNode;
  children: React.ReactNode;
  refresh?: { refreshing: boolean; refresh: () => void };
  /** Stays at the bottom of the screen, under the thumb */
  footer?: React.ReactNode;
}
export const Screen: React.FC<ScreenProps> = ({ title, note, photo = 'deadlift', tall, back, actions, children, refresh, footer }) => {
  const { colors } = useTheme();
  const { top, bottom } = useSafeAreaInsets();
  const navigation = useNavigation();
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView keyboardShouldPersistTaps="handled" refreshControl={refresh && <RefreshControl refreshing={refresh.refreshing} onRefresh={refresh.refresh} tintColor={colors.primary} />} contentContainerStyle={{ paddingBottom: footer ? 24 : bottom + 32 }}>
        <Floor photo={photo} style={{ paddingTop: top + 8, minHeight: tall ? 270 : 176, paddingHorizontal: 18, paddingBottom: 18, justifyContent: 'space-between', borderBottomLeftRadius: 26, borderBottomRightRadius: 26 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', minHeight: 48, marginHorizontal: -8 }}>
            {back ? <IconButton icon="arrow-back" label="Back" color={onFloor.text} onPress={() => navigation.goBack()} /> : <View />}
            <View style={{ flexDirection: 'row' }}>{actions}</View>
          </View>
          <View>
            <Text kind="wall" color={onFloor.text} accessibilityRole="header" numberOfLines={3}>{title}</Text>
            {!!note && <Text color={onFloor.quiet} style={{ marginTop: 4 }}>{note}</Text>}
          </View>
        </Floor>
        <View style={{ padding: 18, gap: 22 }}>{children}</View>
      </ScrollView>
      {footer && <View style={{ padding: 14, paddingBottom: Math.max(bottom, 14), borderTopWidth: 1, borderColor: colors.border, backgroundColor: colors.background }}>{footer}</View>}
    </KeyboardAvoidingView>
  );
};
