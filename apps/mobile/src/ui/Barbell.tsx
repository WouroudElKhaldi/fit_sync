import React from 'react';
import { View } from 'react-native';
import { weight, type Week } from '../lib/format';
import { useTheme } from '../theme';
import { Text } from './index';

const Bar: React.FC<{ plates: number; size?: number; color: string; children?: React.ReactNode; slots?: number }> = ({ plates, size = 34, color, slots = 10 }) => {
  const { colors } = useTheme();
  const full = Math.floor(plates);
  const rest = plates - full;
  const heights = [...Array.from({ length: full }, () => size), ...(rest > 0.05 ? [size * (0.35 + rest * 0.5)] : [])];
  return (
    <View style={{ flex: 1, height: size, flexDirection: 'row', alignItems: 'center', gap: 3, paddingLeft: 16 }}>
      <View style={{ position: 'absolute', left: 0, right: 0, height: 6, borderRadius: 3, backgroundColor: colors.border }} />
      <View style={{ position: 'absolute', left: 9, width: 5, height: 15, borderRadius: 2, backgroundColor: colors.faint }} />
      {heights.map((height, i) => <View key={i} style={{ width: `${80 / slots}%`, maxWidth: 26, height, borderRadius: 4, backgroundColor: color }} />)}
    </View>
  );
};

/** One plate for each workout this week. The empty ones are still to do. */
export const GoalBar: React.FC<{ done: number; goal: number }> = ({ done, goal }) => {
  const { colors } = useTheme();
  const slots = Math.max(goal, done, 1);
  return (
    <View accessibilityLabel={`${done} of ${goal} workouts this week`} style={{ height: 54, flexDirection: 'row', alignItems: 'center', gap: 5, paddingLeft: 20 }}>
      <View style={{ position: 'absolute', left: 0, right: 0, height: 8, borderRadius: 4, backgroundColor: colors.border }} />
      <View style={{ position: 'absolute', left: 11, width: 6, height: 22, borderRadius: 2, backgroundColor: colors.faint }} />
      {Array.from({ length: slots }, (_, i) => <View key={i} style={{ flex: 1, maxWidth: 34, height: 54, borderRadius: 6, backgroundColor: i < done ? colors.primary : colors.card, borderWidth: i < done ? 0 : 2, borderColor: colors.border }} />)}
    </View>
  );
};

const STEPS = [50, 100, 250, 500, 1000, 1500, 2500, 5000, 10000, 25000];
export const BarbellChart: React.FC<{ weeks: Week[] }> = ({ weeks }) => {
  const most = Math.max(...weeks.map((w) => w.volume));
  const step = STEPS.find((s) => most / s <= 10) ?? most / 10;
  return (
    <View style={{ gap: 10 }}>
      {weeks.map((week, i) => (
        <View key={week.label} accessible accessibilityLabel={`${week.label}: ${weight(week.volume)}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Text kind="small" color={i === weeks.length - 1 ? 'text' : 'quiet'} style={{ width: 72 }}>{week.label}</Text>
          <Bar plates={week.volume / step} color={i === weeks.length - 1 ? '#c98a3c' : '#9a86dd'} />
          <Text kind="small" style={{ width: 56, textAlign: 'right', fontFamily: 'Archivo_700Bold' }}>{weight(week.volume)}</Text>
        </View>
      ))}
      <Text kind="small" color="quiet">One plate is {weight(step)}</Text>
    </View>
  );
};
