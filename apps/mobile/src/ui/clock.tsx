import { useIsFocused } from '@react-navigation/native';
import { setStatusBarStyle } from 'expo-status-bar';
import React, { useEffect, useState } from 'react';
import { Animated, View } from 'react-native';
import { useTheme } from '../theme';
import { useInsets } from './insets';

/** The colour of the clock and the battery of the phone, for the page you are looking at. Pages behind it stay open, so every page sets it again when it comes back. */
export const useClock = (style: 'light' | 'dark', on = true) => {
  const focused = useIsFocused() && on;
  useEffect(() => {
    if (!focused) return;
    setStatusBarStyle(style);
    // The page before it may still be leaving and set its own.
    const timer = setTimeout(() => setStatusBarStyle(style), 450);
    return () => clearTimeout(timer);
  }, [focused, style]);
};

export interface Clock { /** Its colour on the header */ header: 'light' | 'dark'; /** Off while another list is in front */ on?: boolean }
/** On top of a page that scrolls: when its header is gone, words would run through the clock. This keeps them apart. */
export const ClockBand: React.FC<{ scroll: Animated.Value; /** Scrolled this far, the header is gone */ after: number } & Clock> = ({ scroll, after, header, on }) => {
  const { colors } = useTheme();
  const { top } = useInsets();
  const [gone, setGone] = useState(false);
  useEffect(() => {
    const id = scroll.addListener(({ value }) => setGone(value > after - top));
    return () => scroll.removeListener(id);
  }, [scroll, after, top]);
  useClock(gone ? (colors.isDark ? 'light' : 'dark') : header, on);
  if (!gone || !top) return null;
  return <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, height: top, backgroundColor: colors.background, opacity: 0.94 }} />;
};
