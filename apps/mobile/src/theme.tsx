import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';

/** Same idea as the dashboard: a rubber gym floor, soft lilac to act, bronze for records. */
const dark = {
  isDark: true,
  background: '#151417',
  card: '#1f1e23',
  raised: '#2b2930',
  border: '#37353d',
  text: '#f4f2f0',
  quiet: '#b5b1bc',
  faint: '#8b8794',
  primary: '#c3b1ff',
  onPrimary: '#1d1037',
  /** Buttons and everything chosen */
  fill: '#cdbfff',
  onFill: '#1f1a2b',
  bronze: '#e3a65c',
  good: '#7bd6a6',
  danger: '#ff9d92',
};
const light: typeof dark = {
  isDark: false,
  background: '#f3f1f6',
  card: '#ffffff',
  raised: '#edeaf4',
  border: '#e0dce8',
  text: '#1b1a1e',
  quiet: '#5a5662',
  faint: '#7a7684',
  primary: '#7150d6',
  onPrimary: '#ffffff',
  fill: '#1f1a2b',
  onFill: '#ffffff',
  bronze: '#8a5410',
  good: '#146c43',
  danger: '#b3261e',
};
export type Colors = typeof dark;

/** The floor and the photos are always dark, so what stands on them uses these. */
export const onFloor = { ...dark, background: '#1b1a1e', text: '#f7f5fb', quiet: '#cfcbd8' };
export const INK = '#1f1a2b';
/** Solid blocks of colour. What stands on them is always INK, in both themes. */
export const TONES = { lilac: '#cdbfff', peach: '#ffc892', mint: '#b4e8cf', chalk: '#f1ece1' } as const;
export type Tone = keyof typeof TONES;
export const LILAC = TONES.lilac;
/** Quiet things on a solid block */
export const ON_TONE = { quiet: 'rgba(31,26,43,0.72)', raised: 'rgba(31,26,43,0.1)', line: 'rgba(31,26,43,0.16)', accent: '#8467e6' } as const;

export const FONT = {
  regular: 'Archivo_400Regular',
  medium: 'Archivo_500Medium',
  bold: 'Archivo_700Bold',
  wall: 'BarlowCondensed_800ExtraBold',
} as const;

const KEY = 'theme_preference';
const ThemeContext = createContext<{ colors: Colors; toggle: () => void }>({ colors: dark, toggle: () => {} });

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const system = useColorScheme();
  const [choice, setChoice] = useState<string | null>(null);
  useEffect(() => {
    AsyncStorage.getItem(KEY).then(setChoice, () => null);
  }, []);
  const isDark = (choice ?? system) !== 'light';
  const value = useMemo(
    () => ({
      colors: isDark ? dark : light,
      toggle: () => {
        const next = isDark ? 'light' : 'dark';
        setChoice(next);
        void AsyncStorage.setItem(KEY, next);
      },
    }),
    [isDark],
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export const useTheme = () => useContext(ThemeContext);
