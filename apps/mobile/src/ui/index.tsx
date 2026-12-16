import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { BottomTabBarHeightContext } from '@react-navigation/bottom-tabs';
import { useNavigation } from '@react-navigation/native';
import { Image as Picture } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Animated, Image, Platform, Pressable, RefreshControl, Text as RNText, TextInput, useWindowDimensions, View, type StyleProp, type TextInputProps, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import { mediaUrl } from '../lib/api';
import { count, initials } from '../lib/format';
import { useOffline, waiting } from '../lib/offline';
import { FONT, INK, LILAC, onFloor, TONES, useTheme, type Colors, type Tone } from '../theme';
import { ATHLETES, PHOTOS, type Athlete, type Photo } from './media';
import { ClockBand } from './clock';
import { useInsets } from './insets';
import KeyboardRoom from './KeyboardRoom';
import { Drop, FILL, Glass, Page, Shine } from './glass';
import { Enter, ScrollContext, useCalm, useDrift, useScroll } from './motion';

export type IconName = React.ComponentProps<typeof MaterialIcons>['name'];
const FLOOR = require('../../assets/floor.png');
export { Glass, Page } from './glass';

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
interface ButtonProps { label: string; onPress: () => unknown; icon?: IconName; look?: 'primary' | 'plain' | 'ink' | 'danger'; disabled?: boolean; style?: StyleProp<ViewStyle>; big?: boolean; /** Dark words, on a solid block colour */ ink?: boolean }
/** While its work runs, the button waits and cannot be pressed twice. */
export const Button: React.FC<ButtonProps> = ({ label, onPress, icon, look = 'primary', disabled, style, big, ink }) => {
  const { colors, glass } = useTheme();
  const [busy, setBusy] = useState(false);
  const [shine, setShine] = useState(0);
  const [back, plainFront] = { primary: [colors.fill, colors.onFill], plain: [colors.raised, colors.text], ink: [INK, '#ffffff'], danger: ['transparent', colors.danger] }[look];
  const front = ink ? INK : plainFront;
  const press = async () => {
    setBusy(true);
    try {
      await onPress();
    } finally {
      setBusy(false);
    }
  };
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: disabled || busy, busy }} disabled={disabled || busy} onPress={press} onPressIn={() => look === 'primary' && setShine((n) => n + 1)} style={({ pressed }) => [{ minHeight: big ? 62 : 50, overflow: 'hidden', paddingHorizontal: 20, borderRadius: 31, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: back, opacity: disabled ? 0.45 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] }, look === 'danger' && { borderWidth: 1, borderColor: colors.border }, style]}>
      {look === 'primary' && glass && <LinearGradient pointerEvents="none" colors={[`rgba(255,255,255,${colors.isDark || ink ? 0.55 : 0.22})`, 'rgba(255,255,255,0.04)', 'rgba(255,255,255,0)']} locations={[0, 0.5, 1]} style={FILL} />}
      {look === 'primary' && <Shine run={shine} />}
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
export const Card: React.FC<{ children: React.ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; tone?: Tone; label?: string }> = ({ children, style, onPress, tone, label }) => {
  const { colors, glass } = useTheme();
  const [shine, setShine] = useState(0);
  const look: ViewStyle = { backgroundColor: colors.card, borderRadius: 24, padding: 18, ...((glass || !colors.isDark) && { borderWidth: 1, borderColor: colors.border }), ...(tone && { backgroundColor: TONES[tone], borderWidth: 0 }) };
  // Light comes from the top left, like on real glass. Coloured blocks also get one slow shine when they appear.
  const light = glass && (
    <View pointerEvents="none" style={[FILL, { borderRadius: 23, overflow: 'hidden' }]}>
      <LinearGradient start={{ x: 0, y: 0 }} end={{ x: 0.7, y: 1 }} colors={tone ? ['rgba(255,255,255,0.45)', 'rgba(255,255,255,0)'] : colors.isDark ? ['rgba(255,255,255,0.09)', 'rgba(255,255,255,0)'] : ['rgba(255,255,255,0.6)', 'rgba(255,255,255,0)']} style={FILL} />
      <Shine run={tone ? shine + 1 : shine} delay={shine ? 0 : 500} strength={tone ? 0.55 : 0.2} />
    </View>
  );
  if (!onPress) return <View style={[look, style]}>{light}{children}</View>;
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} onPressIn={() => setShine((n) => n + 1)} style={({ pressed }) => [look, pressed && { transform: [{ scale: 0.98 }] }, style]}>{light}{children}</Pressable>;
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
export const Avatar: React.FC<{ name: string; photo?: string | null; size?: number; online?: boolean }> = ({ name, photo, size = 46, online }) => {
  const { colors } = useTheme();
  const face = FACES[[...name].reduce((hash, c) => (hash * 31 + c.charCodeAt(0)) % 9973, 7) % FACES.length];
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: face, alignItems: 'center', justifyContent: 'center' }}>
      <RNText allowFontScaling={false} style={{ fontFamily: FONT.bold, fontSize: size * 0.34, color: INK }}>{initials(name)}</RNText>
      {!!photo && <Picture source={{ uri: mediaUrl(photo) }} contentFit="cover" transition={160} accessible={false} style={{ position: 'absolute', width: size, height: size, borderRadius: size / 2 }} />}
      {online && <View accessibilityLabel="Online" style={{ position: 'absolute', right: 0, bottom: 0, width: 14, height: 14, borderRadius: 7, backgroundColor: '#4fc08a', borderWidth: 2, borderColor: colors.card }} />}
    </View>
  );
};
export const PersonRow: React.FC<{ name: string; photo?: string | null; note?: string | null; online?: boolean; onPress?: () => void; children?: React.ReactNode }> = ({ name, photo, note, online, onPress, children }) => {
  const look: ViewStyle = { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60 };
  const content = (
    <>
      <Avatar name={name} photo={photo} online={online} />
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
  const [width, setWidth] = useState(0);
  return (
    <View accessibilityRole="radiogroup" style={{ padding: 5, borderRadius: 30, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border }}>
      <View style={{ flexDirection: 'row' }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <Drop index={Math.max(0, options.findIndex((o) => o.value === value))} count={options.length} width={width} style={{ borderRadius: 24, backgroundColor: colors.fill }} />
      {options.map((option) => {
        const on = option.value === value;
        return <Pressable key={option.value} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => onChange(option.value)} style={{ flex: 1, minHeight: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: on && !width ? colors.fill : 'transparent' }}><Text kind="strong" color={on ? colors.onFill : colors.text}>{option.label}</Text></Pressable>;
      })}
      </View>
    </View>
  );
};

const STAR = '#d69440';
export const Stars: React.FC<{ value: number; color?: string }> = ({ value, color = STAR }) => (
  <View accessible accessibilityLabel={`${value} of 5 stars`} style={{ flexDirection: 'row' }}>
    {[1, 2, 3, 4, 5].map((star) => <Icon key={star} name={star <= value ? 'star' : 'star-border'} size={22} color={color} />)}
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

/** What happened after you pressed something */
export const Note: React.FC<{ note: { text: string; good: boolean } | null }> = ({ note }) => (note ? <Text accessibilityRole="alert" color={note.good ? 'good' : 'danger'}>{note.text}</Text> : null);

/** Yes or no, before something that cannot be undone. */
export const confirm = (title: string, message: string, yes: string) =>
  new Promise<boolean>((answer) => {
    if (Platform.OS === 'web') return answer(globalThis.confirm(`${title}\n\n${message}`));
    Alert.alert(title, message, [{ text: 'Cancel', style: 'cancel', onPress: () => answer(false) }, { text: yes, style: 'destructive', onPress: () => answer(true) }], { onDismiss: () => answer(false) });
  });

// ─── Screens ─────────────────────────────────────────────
/** The rubber floor of the gym. */
export const Floor: React.FC<{ children?: React.ReactNode; style?: StyleProp<ViewStyle> }> = ({ children, style }) => (
  <View style={[{ backgroundColor: onFloor.background, overflow: 'hidden' }, style]}>
    <View pointerEvents="none" style={FILL}><Image source={FLOOR} resizeMode="repeat" style={{ width: '100%', height: '100%' }} /></View>
    {children}
  </View>
);

/** One of ours, or the address of a photo from the library. */
export type Shot = Photo | { uri: string };
/** Photo, darker where the words are. It fills the whole width and moves slower than the page. */
export const PhotoFill: React.FC<{ photo: Shot; still?: boolean; shade?: readonly [string, string, string] }> = ({ photo, still, shade = ['rgba(21,20,23,0.45)', 'rgba(21,20,23,0.05)', 'rgba(21,20,23,0.94)'] }) => {
  const drift = useDrift();
  const depth = useDepth(still ? 0 : 0.45);
  return (
    <View pointerEvents="none" style={[FILL, { overflow: 'hidden' }]}>
      <Animated.View style={[FILL, depth]}>
        <Animated.Image source={typeof photo === 'string' ? PHOTOS[photo] : photo} resizeMode="cover" style={[{ width: '100%', height: '100%' }, !still && drift]} />
      </Animated.View>
      <LinearGradient colors={shade} locations={[0, 0.35, 1]} style={FILL} />
    </View>
  );
};
/** Follows the page at a part of its speed, and grows when the page is pulled down. 0 is glued to the page. */
const useDepth = (part: number) => {
  const scroll = useScroll();
  const calm = useCalm();
  if (!scroll || !part || calm) return null;
  return { transform: [{ translateY: scroll.interpolate({ inputRange: [-200, 0, 400], outputRange: [-100, 0, 400 * part], extrapolateRight: 'clamp' }) }, { scale: scroll.interpolate({ inputRange: [-200, 0, 1], outputRange: [1.5, 1, 1] }) }] } as const;
};

/** Counts up to its value. A screen reader hears only the value. */
export const CountUp: React.FC<{ value: number; digits?: number; unit?: string; color?: string; size?: number }> = ({ value, digits = 0, unit, color = 'primary', size = 32 }) => {
  const calm = useCalm();
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (calm) {
      setShown(value);
      return;
    }
    const start = Date.now();
    const timer = setInterval(() => {
      const t = Math.min(1, (Date.now() - start) / 800);
      setShown(value * (1 - (1 - t) ** 4));
      if (t === 1) clearInterval(timer);
    }, 33);
    return () => clearInterval(timer);
  }, [value, calm]);
  return <Text kind="figure" color={color} style={{ fontSize: size, lineHeight: size * 1.08 }} accessibilityLabel={`${value.toFixed(digits)} ${unit ?? ''}`}>{shown.toFixed(digits)}{unit ? ` ${unit}` : ''}</Text>;
};

export interface Score { value: number; label: string; digits?: number; unit?: string }
const Scoreboard: React.FC<{ stats: Score[] }> = ({ stats }) => (
  <View style={{ gap: 8, alignItems: 'flex-start' }}>
    {stats.map((s) => (
      <View key={s.label} style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 16, backgroundColor: INK }}>
        <CountUp value={s.value} digits={s.digits} unit={s.unit} color="#ffffff" size={23} />
        <Text kind="small" color="#ffffff">{s.label}</Text>
      </View>
    ))}
  </View>
);

/** Only there when it matters: no internet, or something still to send. */
export const ConnectionNote: React.FC<{ above?: number }> = ({ above }) => {
  const offline = useOffline();
  const left = waiting(offline);
  if (offline.online || !offline.owner) return null;
  return (
    <View accessibilityRole="alert" style={[{ flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 14, marginBottom: 8, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 22, backgroundColor: TONES.peach }, above !== undefined && { position: 'absolute', left: 0, right: 0, bottom: above }]}>
      <Icon name="cloud-off" size={20} color={INK} />
      <Text kind="small" color={INK} style={{ flex: 1, fontFamily: FONT.bold }}>{left ? `Offline. ${count(left, 'workout')} will be sent later.` : 'Offline. You can still train.'}</Text>
    </View>
  );
};

interface HeaderProps {
  title: string;
  note?: string;
  stats?: Score[];
  /** Main screens: a person in front of a word as wide as the screen */
  athlete?: Athlete;
  tone?: Tone;
  /** Everywhere else: one photo with the title on it */
  photo?: Shot;
  /** Instead of a photo: a drawing on a coloured light */
  art?: React.ReactNode;
  tall?: boolean;
  back?: boolean;
  actions?: React.ReactNode;
  /** On the stage, under the person */
  onStage?: React.ReactNode;
}
/** Width of the wall lettering for a height of 1, so that a word fills the screen on every phone. */
const wide = (word: string) => [...word.toUpperCase()].reduce((sum, c) => sum + (c === 'W' ? 0.69 : c === 'M' ? 0.62 : /[I'.]/.test(c) ? 0.25 : c === ' ' ? 0.2 : 0.475), 0);

const Stage: React.FC<HeaderProps & { athlete: Athlete }> = ({ title, note, stats, athlete, tone = 'lilac', tall, back, actions, onStage }) => {
  const { top } = useInsets();
  const { width } = useWindowDimensions();
  const wordDepth = useDepth(0.5);
  const personDepth = useDepth(0.22);
  const { source, ratio } = ATHLETES[athlete];
  const flex = athlete === 'flex';
  // Next to the person a short word stays readable to its last letter. A narrow person leaves more room for it.
  const room = tall || flex ? 1 : Math.min(0.9, Math.max(0.74, 1 - (0.6 * Math.min(0.62 * Math.min(width, 520), 194 * ratio)) / Math.min(width, 520)));
  const size = Math.min(((Math.min(width, 560) - 30) * room) / wide(title), tall ? 210 : 150);
  const height = (tall ? 440 : stats ? 300 : size < 105 ? 206 : 252) + (onStage ? 70 : 0);
  // Arms may leave the screen, the face may not.
  const person = flex ? Math.max(height + top, (width * 0.98) / ratio) : Math.min(height - (tall ? 92 : 58), ((tall ? 0.98 : 0.62) * Math.min(width, 520)) / ratio);
  return (
    <View style={{ backgroundColor: TONES[tone], height: height + top, paddingTop: top, overflow: 'hidden', borderBottomLeftRadius: 34, borderBottomRightRadius: 34 }}>
      <LinearGradient pointerEvents="none" colors={['rgba(255,255,255,0.42)', 'rgba(255,255,255,0)']} style={[FILL, { height: '70%' }]} />
      <Animated.View style={[FILL, { zIndex: flex ? 1 : 0 }, !flex && wordDepth]} pointerEvents="none">
      <Enter from={{ y: 40 }} style={[{ position: 'absolute', left: 14, right: 0 }, flex ? { bottom: 6 } : { top: top + 46 }]}>
        <Text kind="wall" color={INK} accessibilityRole="header" allowFontScaling={false} numberOfLines={1} style={{ fontSize: size, lineHeight: size * 1.02, letterSpacing: -size * 0.012 }}>{title}</Text>
      </Enter>
      </Animated.View>
      <Animated.View style={[FILL, personDepth]} pointerEvents="none">
        <Enter from={{ x: 60 }} delay={120} style={flex ? { position: 'absolute', left: Math.min(-14, (width - person * ratio) * 0.32), top: 0 } : { position: 'absolute', right: tall ? (Math.min(width, 900) - person * ratio) / 2 : -8, bottom: 0 }}>
          <Image source={source} resizeMode="contain" accessible={false} style={{ height: person, width: person * ratio }} />
        </Enter>
        {flex && <LinearGradient colors={[`${TONES[tone]}00`, TONES[tone]]} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 150 }} />}
      </Animated.View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48, paddingHorizontal: 10, zIndex: 2 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
          {back && <BackButton color={INK} />}
          {!!note && <Text kind="strong" color={INK} numberOfLines={1} style={{ marginLeft: 8, flexShrink: 1 }}>{note}</Text>}
        </View>
        <View style={{ flexDirection: 'row' }}>{actions}</View>
      </View>
      {(stats || onStage) && !flex && <Enter from={{ x: -24 }} delay={200} style={{ position: 'absolute', left: 14, right: 14, bottom: 14, gap: 12 }}>{stats && <Scoreboard stats={stats} />}{onStage}</Enter>}
    </View>
  );
};
/** Glass under buttons on a photo. It lies inside the page, so it is see-through and not blurred. */
export const Veil: React.FC<{ children: React.ReactNode }> = ({ children }) => <View style={{ flexDirection: 'row', borderRadius: 24, backgroundColor: 'rgba(20,19,23,0.5)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)' }}>{children}</View>;
export const BackButton: React.FC<{ color: string; background?: string }> = ({ color, background }) => {
  const navigation = useNavigation();
  return <IconButton icon="arrow-back" label="Back" color={color} background={background} onPress={() => navigation.goBack()} />;
};

export const ScreenHeader: React.FC<HeaderProps> = (header) => {
  const { top } = useInsets();
  const { title, note, stats, athlete, photo = 'full', art, tall, back, actions, onStage } = header;
  if (athlete) return <Stage {...header} athlete={athlete} />;
  return (
    <View style={{ backgroundColor: onFloor.background, paddingTop: top + 4, minHeight: (tall ? 400 : 300) + top, paddingHorizontal: 18, paddingBottom: 20, justifyContent: 'space-between', overflow: 'hidden', borderBottomLeftRadius: 34, borderBottomRightRadius: 34 }}>
      {art ? (
        <View pointerEvents="none" style={FILL}>
          <LinearGradient start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} colors={['#4a3a8c', '#2a2342', '#1b1a1e']} style={FILL} />
          <View style={{ position: 'absolute', right: 8, top: top + 30, bottom: 20, justifyContent: 'center' }}>{art}</View>
          <LinearGradient colors={['rgba(21,20,23,0)', 'rgba(21,20,23,0.85)']} locations={[0.35, 1]} style={FILL} />
        </View>
      ) : <PhotoFill photo={photo} />}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', minHeight: 48, marginHorizontal: -8 }}>
        {back ? <Veil><BackButton color="#ffffff" /></Veil> : <View />}
        {actions ? <Veil>{actions}</Veil> : <View />}
      </View>
      <Enter from={{ x: -24 }} style={{ gap: 8 }}>
        <Text kind="wall" color={onFloor.text} accessibilityRole="header" numberOfLines={3}>{title}</Text>
        {!!note && <Text color={onFloor.quiet}>{note}</Text>}
        {stats && <Scoreboard stats={stats} />}
        {onStage}
      </Enter>
    </View>
  );
};

/** The room the floating tab bar takes at the bottom. Nothing outside the tabs. */
export const TAB_BAR = 66;
export const useTabSpace = () => {
  const { bottom } = useInsets();
  return useContext(BottomTabBarHeightContext) === undefined ? 0 : TAB_BAR + Math.max(bottom, 12);
};

interface ScreenProps extends HeaderProps {
  children: React.ReactNode;
  refresh?: { refreshing: boolean; refresh: () => void };
  /** Stays at the bottom of the screen, under the thumb */
  footer?: React.ReactNode;
  /** Instead of the usual header */
  top?: React.ReactNode;
}
export const Screen: React.FC<ScreenProps> = ({ children, refresh, footer, top, ...header }) => {
  const { colors } = useTheme();
  const { bottom } = useInsets();
  const tabs = useTabSpace();
  const [foot, setFoot] = useState(0);
  const [head, setHead] = useState(220);
  const scroll = useRef(new Animated.Value(0)).current;
  const follow = useMemo(() => Animated.event([{ nativeEvent: { contentOffset: { y: scroll } } }], { useNativeDriver: Platform.OS !== 'web' }), [scroll]);
  return (
    <KeyboardRoom>
      <Page over={<>
        <ClockBand scroll={scroll} after={head} header={!top && header.athlete ? 'dark' : 'light'} />
        <ConnectionNote above={footer ? foot : tabs || bottom} />
        {footer && <View pointerEvents="box-none" onLayout={(e) => setFoot(e.nativeEvent.layout.height)} style={{ position: 'absolute', left: 0, right: 0, bottom: 0 }}><Glass round={34} solid={colors.background} style={{ margin: 10, marginBottom: Math.max(bottom, 10), padding: 8 }}>{footer}</Glass></View>}
      </>}>
      <ScrollContext.Provider value={scroll}>
      <Animated.ScrollView onScroll={follow} scrollEventThrottle={16} keyboardShouldPersistTaps="handled" refreshControl={refresh && <RefreshControl refreshing={refresh.refreshing} onRefresh={refresh.refresh} tintColor={colors.primary} />} contentContainerStyle={{ paddingBottom: footer ? foot + 14 : (tabs || bottom) + 32 }}>
        <View onLayout={(e) => setHead(e.nativeEvent.layout.height)}>{top ?? <ScreenHeader {...header} />}</View>
        <Enter style={{ padding: 18, gap: 22 }}>{children}</Enter>
      </Animated.ScrollView>
      </ScrollContext.Provider>
      </Page>
    </KeyboardRoom>
  );
};
