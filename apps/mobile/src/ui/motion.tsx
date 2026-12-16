import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing } from 'react-native';

/** True when the person asked their phone for less motion. */
export function useCalm() {
  const [calm, setCalm] = useState(false);
  useEffect(() => {
    let current = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((on) => current && setCalm(on));
    const listener = AccessibilityInfo.addEventListener('reduceMotionChanged', setCalm);
    return () => {
      current = false;
      listener.remove();
    };
  }, []);
  return calm;
}

/** How far the page is scrolled, for things that move at another speed. */
export const ScrollContext = createContext<Animated.Value | null>(null);
export const useScroll = () => useContext(ScrollContext);

/** A photo that slowly moves closer and back. */
export function useDrift(time = 18_000) {
  const calm = useCalm();
  const value = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (calm) return;
    const part = (toValue: number) => Animated.timing(value, { toValue, duration: time, easing: Easing.inOut(Easing.ease), useNativeDriver: true });
    const loop = Animated.loop(Animated.sequence([part(1), part(0)]));
    loop.start();
    return () => loop.stop();
  }, [calm, time, value]);
  return { transform: [{ scale: value.interpolate({ inputRange: [0, 1], outputRange: [1.03, 1.16] }) }, { translateY: value.interpolate({ inputRange: [0, 1], outputRange: [0, -6] }) }] };
}

/** Comes in from a side, once. */
export const Enter: React.FC<{ from?: { x?: number; y?: number }; delay?: number; style?: object; children: React.ReactNode }> = ({ from = { y: 14 }, delay = 0, style, children }) => {
  const calm = useCalm();
  const value = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(value, { toValue: 1, duration: calm ? 0 : 480, delay: calm ? 0 : delay, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [calm, delay, value]);
  const move = (distance = 0) => value.interpolate({ inputRange: [0, 1], outputRange: [distance, 0] });
  return <Animated.View style={[style, { opacity: value, transform: [{ translateX: move(from.x) }, { translateY: move(from.y) }] }]}>{children}</Animated.View>;
};
