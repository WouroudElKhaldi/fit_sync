import * as Haptics from 'expo-haptics';
import React, { useEffect, useRef, useState } from 'react';
import { Platform, View } from 'react-native';
import { clock, secondsSince } from '../lib/format';
import { useTheme } from '../theme';
import { Button, Text } from '../ui';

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

export const TotalClock: React.FC<{ since: string }> = ({ since }) => {
  const seconds = useSeconds(since);
  return <Text kind="figure" style={{ fontSize: 34, lineHeight: 38 }} accessibilityLabel={`Training for ${Math.floor(seconds / 60)} minutes`}>{clock(seconds)}</Text>;
};

interface Props {
  phase: 'ready' | 'running' | 'resting';
  since?: string;
  /** Seconds to hold, or to rest */
  goal: number | null;
  /** "Barbell Squat, set 2" */
  label: string;
  onStart: () => void;
  onDone: () => void;
}

/** Always at the bottom: one big clock and one big button. Start the set, end the set, rest. */
const SetTimer: React.FC<Props> = ({ phase, since, goal, label, onStart, onDone }) => {
  const { colors } = useTheme();
  const seconds = useSeconds(since);
  const reached = goal !== null && phase !== 'ready' && seconds >= goal;
  const buzzed = useRef<string | null>(null);
  useEffect(() => {
    if (!reached || !since || buzzed.current === since) return;
    // Opened the app again long after it ended? Then no more noise.
    if (seconds - goal! < 3) buzz();
    buzzed.current = since;
  }, [reached, since, seconds, goal]);

  const running = phase === 'running';
  const color = running ? 'primary' : reached ? 'good' : 'bronze';
  const left = goal === null ? 0 : goal - seconds;
  const title = phase === 'ready' ? 'Next' : running ? (goal ? (reached ? 'Goal reached, go on or stop' : 'Hold') : 'This set') : reached ? 'Rested. Ready?' : 'Rest';
  const shown = phase === 'ready' ? null : goal === null ? clock(seconds) : reached ? `+${clock(-left)}` : clock(left);

  return (
    <View style={{ gap: 12 }}>
      {goal !== null && phase !== 'ready' && <View style={{ height: 6, borderRadius: 3, backgroundColor: colors.raised, overflow: 'hidden' }}><View style={{ height: 6, borderRadius: 3, width: `${Math.min(100, (seconds / Math.max(1, goal)) * 100)}%`, backgroundColor: colors[color] }} /></View>}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <View style={{ flex: 1 }}>
          <Text kind="small" color="quiet">{title}</Text>
          {shown ? <Text kind="figure" color={color} style={{ fontSize: 58, lineHeight: 60, fontVariant: ['tabular-nums'] }} accessibilityLabel={`${title}: ${shown}`}>{shown}</Text> : null}
          <Text kind={shown ? 'small' : 'strong'} color={shown ? 'quiet' : 'text'} numberOfLines={2}>{label}</Text>
        </View>
        {running ? <Button big icon="check" label="Set done" onPress={onDone} /> : <Button big icon="play-arrow" label="Start set" onPress={onStart} />}
      </View>
    </View>
  );
};

export default SetTimer;
