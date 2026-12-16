import * as Haptics from 'expo-haptics';
import React, { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { clock, secondsSince } from '../lib/format';
import Figure from '../library/Figure';
import { INK, ON_TONE, useTheme, type Tone } from '../theme';
import { Icon, Text } from '../ui';
import Ring from '../ui/Ring';

const buzz = () => {
  if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
};

/** Seconds since a saved moment, so it stays right when the phone was locked or the app was closed. */
export function useSeconds(since: string | undefined) {
  const [, tick] = useState(0);
  useEffect(() => {
    if (!since) return;
    const timer = setInterval(() => tick((n) => n + 1), 250);
    return () => clearInterval(timer);
  }, [since]);
  return since ? secondsSince(since) : 0;
}

export interface Timing {
  phase: 'ready' | 'running' | 'resting';
  since?: string;
  /** Seconds to hold, or to rest */
  goal: number | null;
}
/** The whole screen takes the colour of the moment: you see it from the floor, without reading. */
export function useTiming({ phase, since, goal }: Timing) {
  const seconds = useSeconds(since);
  const reached = goal !== null && phase !== 'ready' && seconds >= goal;
  const buzzed = useRef<string | null>(null);
  useEffect(() => {
    if (!reached || !since || buzzed.current === since) return;
    // Opened the app again long after it ended? Then no more noise.
    if (seconds - goal! < 3) buzz();
    buzzed.current = since;
  }, [reached, since, seconds, goal]);
  const tone: Tone | undefined = phase === 'ready' ? undefined : phase === 'running' ? 'lilac' : reached ? 'mint' : 'peach';
  return { seconds, reached, tone };
}

/** One big clock in a ring. */
const Dial: React.FC<Timing & { seconds: number; reached: boolean; size: number; move?: string | null; equipment?: string | null }> = ({ phase, goal, seconds, reached, size, move, equipment }) => {
  const { colors } = useTheme();
  const ready = phase === 'ready';
  const left = goal === null ? 0 : goal - seconds;
  const title = ready ? 'Next set' : phase === 'running' ? (goal ? (reached ? 'Goal reached' : 'Hold') : 'This set') : reached ? 'Rested. Ready?' : 'Rest';
  const shown = goal === null ? clock(seconds) : reached ? `+${clock(-left)}` : clock(left);
  // Without a goal the ring goes round once a minute. A rest runs empty, a hold fills up.
  const value = ready ? 0 : goal === null ? (seconds % 60) / 60 : phase === 'resting' ? (reached ? 1 : left / Math.max(1, goal)) : seconds / Math.max(1, goal);
  return (
    <Ring size={size} width={18} value={value} color={INK} track={ready ? colors.raised : ON_TONE.raised}>
      {move ? <Figure move={move} equipment={equipment} height={size * (ready ? 0.62 : 0.34)} onTone={!ready} still={phase === 'resting'} /> : <Icon name="fitness-center" size={size * (ready ? 0.3 : 0.18)} color={ready ? colors.primary : INK} />}
      {!ready && <Text kind="figure" color={INK} allowFontScaling={false} style={{ fontSize: size * 0.33, lineHeight: size * 0.34, fontVariant: ['tabular-nums'] }} accessibilityLabel={`${title}: ${shown}`}>{shown}</Text>}
      <Text kind="small" color={ready ? 'quiet' : INK} style={{ fontFamily: 'Archivo_700Bold', maxWidth: size * 0.7, textAlign: 'center' }}>{title}</Text>
    </Ring>
  );
};

export default Dial;
