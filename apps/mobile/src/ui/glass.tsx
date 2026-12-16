import { useIsFocused } from '@react-navigation/native';
import { BlurTargetView, BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import React, { memo, useEffect, useRef, useState, useSyncExternalStore, type ComponentRef, type RefObject } from 'react';
import { Animated, Easing, Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';
import { useTheme } from '../theme';
import { useCalm } from './motion';

/** Fills its parent. Not width: 100%, because on a phone that leaves the padding of the parent out. */
export const FILL = StyleSheet.absoluteFill;

// ─── What is behind the glass ────────────────────────────
const LIGHTS = {
  dark: [['#7a5cf0', 0.5, 40, 130, 250], ['#1f9c86', 0.26, 400, 420, 240], ['#d9783a', 0.2, 10, 720, 250]],
  light: [['#b9a2ff', 0.75, 30, 120, 260], ['#8fe3c6', 0.6, 400, 420, 250], ['#ffc59a', 0.6, 10, 730, 260]],
} as const;
/** Soft coloured light. One still picture, so scrolling stays smooth. */
const Backdrop = memo(() => {
  const { colors, glass } = useTheme();
  if (!glass) return null;
  return (
    <View pointerEvents="none" style={FILL}>
      <Svg width="100%" height="100%" viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice">
        <Defs>
          {LIGHTS[colors.isDark ? 'dark' : 'light'].map(([color, strength], i) => (
            <RadialGradient key={color} id={`light${i}`} cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={color} stopOpacity={strength} />
              <Stop offset="1" stopColor={color} stopOpacity={0} />
            </RadialGradient>
          ))}
        </Defs>
        {LIGHTS[colors.isDark ? 'dark' : 'light'].map(([color, , x, y, r], i) => <Circle key={color} cx={x} cy={y} r={r} fill={`url(#light${i})`} />)}
      </Svg>
    </View>
  );
});
Backdrop.displayName = 'Backdrop';

// ─── Which page is under the glass ───────────────────────
type Target = RefObject<ComponentRef<typeof View> | null>;
let front: Target | null = null;
const listeners = new Set<() => void>();
const useFront = () => useSyncExternalStore((l) => (listeners.add(l), () => void listeners.delete(l)), () => front, () => front);
const PageContext = React.createContext<Target | null>(null);

/** Every page: the coloured light, the content, and `over` floating above it. Android can only blur what is inside the target. */
export const Page: React.FC<{ children: React.ReactNode; over?: React.ReactNode; style?: StyleProp<ViewStyle> }> = ({ children, over, style }) => {
  const { colors } = useTheme();
  const target = useRef<ComponentRef<typeof View> | null>(null);
  const focused = useIsFocused();
  useEffect(() => {
    if (!focused) return;
    front = target;
    listeners.forEach((l) => l());
  }, [focused]);
  return (
    <View style={[{ flex: 1, backgroundColor: colors.background }, style]}>
      <BlurTargetView ref={target} style={{ flex: 1, backgroundColor: colors.background }}>
        <Backdrop />
        {children}
      </BlurTargetView>
      <PageContext.Provider value={target}>{over}</PageContext.Provider>
    </View>
  );
};

/** The same light for a window of its own, like a sheet. */
export const SheetPage: React.FC<{ children: React.ReactNode; style?: StyleProp<ViewStyle> }> = ({ children, style }) => {
  const { colors } = useTheme();
  return <View style={[{ flex: 1, backgroundColor: colors.background }, style]}><Backdrop />{children}</View>;
};

// ─── The glass itself ────────────────────────────────────
/** Real blur of what is behind it. For the few things that float: bars, buttons over a photo. Cards use a see-through colour, which costs nothing. */
export const Glass: React.FC<{ children?: React.ReactNode; style?: StyleProp<ViewStyle>; /** What it looks like without glass */ solid?: string; /** Always dark, on a photo */ dark?: boolean; /** Wet and shiny: clearer, with a bright top edge. For one big piece on a photo. */ gloss?: boolean; round?: number }> = ({ children, style, solid, dark, gloss, round = 24 }) => {
  const { colors, glass, look } = useTheme();
  const page = React.useContext(PageContext);
  const current = useFront();
  const target = page ?? current;
  const isDark = dark ?? colors.isDark;
  const shape: ViewStyle = { borderRadius: round, overflow: 'hidden' };
  if (!glass) return <View style={[shape, { backgroundColor: solid ?? colors.card }, style]}>{children}</View>;
  return (
    <View style={[shape, { borderWidth: 1, borderColor: gloss ? 'rgba(255,255,255,0.42)' : isDark ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.95)' }, style]}>
      {(Platform.OS !== 'android' || target) && <BlurView intensity={Math.max(1, gloss ? Math.max(75, look.blur) : look.blur)} tint={isDark ? 'dark' : 'light'} blurTarget={target ?? undefined} blurMethod="dimezisBlurViewSdk31Plus" style={FILL} />}
      <View pointerEvents="none" style={[FILL, { backgroundColor: gloss ? 'rgba(38,26,78,0.34)' : isDark ? 'rgba(28,24,40,0.42)' : 'rgba(255,255,255,0.42)' }]} />
      <LinearGradient pointerEvents="none" colors={isDark ? ['rgba(255,255,255,0.14)', 'rgba(255,255,255,0.01)'] : ['rgba(255,255,255,0.75)', 'rgba(255,255,255,0.1)']} style={FILL} />
      {gloss && (
        <View pointerEvents="none" style={FILL}>
          <LinearGradient colors={['rgba(255,255,255,0.4)', 'rgba(255,255,255,0.06)', 'rgba(255,255,255,0)']} locations={[0, 0.7, 1]} style={{ height: 92 }} />
          <LinearGradient start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} colors={['rgba(255,255,255,0.16)', 'rgba(255,255,255,0)', 'rgba(255,255,255,0)', 'rgba(205,191,255,0.26)']} locations={[0, 0.34, 0.66, 1]} style={FILL} />
          <LinearGradient start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.95)', 'rgba(255,255,255,0)']} style={{ position: 'absolute', left: round, right: round, top: 0, height: 1.5 }} />
        </View>
      )}
      {children}
    </View>
  );
};

/** Light that slides over glass, once each time `run` changes. */
export const Shine: React.FC<{ run: unknown; delay?: number; strength?: number }> = ({ run, delay = 0, strength = 0.35 }) => {
  const { glass } = useTheme();
  const calm = useCalm();
  const [width, setWidth] = useState(0);
  const value = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!run || calm || !width) return;
    value.setValue(0);
    const move = Animated.timing(value, { toValue: 1, duration: 950, delay, easing: Easing.inOut(Easing.cubic), useNativeDriver: true });
    move.start();
    return () => move.stop();
  }, [run, calm, width, delay, value]);
  if (!glass || calm) return null;
  return (
    <View pointerEvents="none" onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={[FILL, { overflow: 'hidden' }]}>
      {width > 0 && (
        <Animated.View style={{ position: 'absolute', top: -40, bottom: -40, width: 110, transform: [{ translateX: value.interpolate({ inputRange: [0, 1], outputRange: [-170, width + 60] }) }, { rotate: '18deg' }] }}>
          <LinearGradient start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} colors={['rgba(255,255,255,0)', `rgba(255,255,255,${strength})`, 'rgba(255,255,255,0)']} style={{ flex: 1 }} />
        </Animated.View>
      )}
    </View>
  );
};

/** The drop of glass behind the chosen thing. It stretches while it glides. */
export const Drop: React.FC<{ index: number; count: number; width: number; style?: StyleProp<ViewStyle> }> = ({ index, count, width, style }) => {
  const calm = useCalm();
  const place = useRef(new Animated.Value(index)).current;
  const stretch = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (calm) {
      place.setValue(index);
      return;
    }
    Animated.parallel([
      Animated.spring(place, { toValue: index, stiffness: 190, damping: 21, mass: 0.9, useNativeDriver: true }),
      Animated.sequence([Animated.timing(stretch, { toValue: 1, duration: 130, easing: Easing.out(Easing.quad), useNativeDriver: true }), Animated.spring(stretch, { toValue: 0, stiffness: 170, damping: 12, mass: 0.8, useNativeDriver: true })]),
    ]).start();
  }, [index, calm, place, stretch]);
  const step = width / count;
  if (!width) return null;
  return (
    <Animated.View
      pointerEvents="none"
      style={[{ position: 'absolute', left: 0, top: 0, bottom: 0, width: step, transform: [{ translateX: Animated.multiply(place, step) }, { scaleX: stretch.interpolate({ inputRange: [0, 1], outputRange: [1, 1.22] }) }, { scaleY: stretch.interpolate({ inputRange: [0, 1], outputRange: [1, 0.88] }) }] }, style]}
    />
  );
};
