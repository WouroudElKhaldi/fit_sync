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

/**
 * Glass: cards let the colours behind them through. More blur makes them more frosted, so words stay easy to read.
 * The text colours do not change, only what is behind them.
 */
const glassOf = (isDark: boolean, blur: number): typeof dark => {
  const frost = blur / 100;
  return isDark
    ? { ...dark, background: '#110f17', card: `rgba(255,255,255,${(0.06 + frost * 0.06).toFixed(3)})`, raised: `rgba(255,255,255,${(0.1 + frost * 0.05).toFixed(3)})`, border: 'rgba(255,255,255,0.15)', quiet: '#c2bdcc', faint: '#a09bab' }
    : { ...light, background: '#eae5f6', card: `rgba(255,255,255,${(0.5 + frost * 0.28).toFixed(3)})`, raised: 'rgba(96,74,170,0.1)', border: 'rgba(255,255,255,0.9)', quiet: '#4f4b58', faint: '#67627a' };
};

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

export interface Look {
  /** Glass, or the plain look without see-through parts */
  style: 'glass' | 'solid';
  /** How strong the blur is, 0 to 100. Only for glass. */
  blur: number;
  mode: 'system' | 'light' | 'dark';
}
const DEFAULT: Look = { style: 'glass', blur: 60, mode: 'system' };
const KEY = 'look';
interface Theme { colors: Colors; look: Look; glass: boolean; setLook: (change: Partial<Look>) => void }
const ThemeContext = createContext<Theme>({ colors: dark, look: DEFAULT, glass: true, setLook: () => {} });

/** The look belongs to this phone. Nobody else sees it and it is not sent anywhere. */
export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const system = useColorScheme();
  const [look, set] = useState<Look>(DEFAULT);
  useEffect(() => {
    void (async () => {
      const [saved, before] = await Promise.all([AsyncStorage.getItem(KEY), AsyncStorage.getItem('theme_preference')]);
      if (saved) set({ ...DEFAULT, ...(JSON.parse(saved) as Partial<Look>) });
      else if (before === 'light' || before === 'dark') set({ ...DEFAULT, mode: before });
    })().catch(() => undefined);
  }, []);
  const isDark = (look.mode === 'system' ? system : look.mode) !== 'light';
  const value = useMemo<Theme>(() => {
    const glass = look.style === 'glass';
    return {
      look,
      glass,
      colors: glass ? glassOf(isDark, look.blur) : isDark ? dark : light,
      setLook: (change) => {
        const next = { ...look, ...change };
        set(next);
        void AsyncStorage.setItem(KEY, JSON.stringify(next));
      },
    };
  }, [isDark, look]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export const useTheme = () => useContext(ThemeContext);
