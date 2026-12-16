import React, { useMemo, useRef } from 'react';
import { PanResponder, Pressable, View } from 'react-native';
import { startOfDay } from '../lib/format';
import type { Plan } from '../lib/types';
import { INK, TONES, useTheme } from '../theme';
import { Icon, Text } from '../ui';
import { dayOfPlan, stateOf } from './plans';

export const mondayOf = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate() - ((date.getDay() + 6) % 7));

/** Monday to Sunday: what is done, what is planned, where you are. Tap a day to open it. */
const Week: React.FC<{ plans: Plan[]; /** Any day in the week to show */ at?: Date; chosen?: Date; onChoose: (date: Date) => void; onSwipe?: (weeks: 1 | -1) => void }> = ({ plans, at = new Date(), chosen, onChoose, onSwipe }) => {
  const { colors } = useTheme();
  const swipe = useRef(onSwipe);
  swipe.current = onSwipe;
  const pan = useMemo(() => PanResponder.create({ onMoveShouldSetPanResponder: (_, g) => !!swipe.current && Math.abs(g.dx) > 14 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5, onPanResponderRelease: (_, g) => Math.abs(g.dx) > 40 && swipe.current?.(g.dx < 0 ? 1 : -1) }), []);
  const today = startOfDay(new Date());
  const monday = mondayOf(at);
  return (
    <View {...pan.panHandlers} style={{ flexDirection: 'row' }}>
      {Array.from({ length: 7 }, (_, i) => {
        const date = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
        const start = date.getTime();
        const here = plans.filter((p) => dayOfPlan(p) === start);
        const done = here.some((p) => stateOf(p) === 'done');
        const missed = here.some((p) => stateOf(p) === 'missed');
        const planned = here.some((p) => stateOf(p) === 'planned' || stateOf(p) === 'started');
        const now = start === today;
        const on = !!chosen && startOfDay(chosen) === start;
        const note = [done && 'trained', planned && 'workout planned', missed && 'workout missed'].filter(Boolean).join(', ');
        return (
          <Pressable key={start} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${date.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' })}${now ? ', today' : ''}${note ? `, ${note}` : ''}`} onPress={() => onChoose(date)} style={({ pressed }) => ({ flex: 1, alignItems: 'center', gap: 6, paddingVertical: 8, borderRadius: 22, backgroundColor: on ? colors.raised : 'transparent', transform: [{ scale: pressed ? 0.94 : 1 }] })}>
            <Text kind="small" color={now ? 'text' : 'quiet'} style={now && { fontFamily: 'Archivo_700Bold' }}>{date.toLocaleDateString([], { weekday: 'narrow' })}</Text>
            <View style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: done ? TONES.mint : on ? colors.fill : colors.card, borderWidth: now ? 2.5 : 0, borderColor: colors.primary }}>
              <Text kind="strong" color={done ? INK : on ? colors.onFill : here.length || now ? 'text' : 'faint'}>{date.getDate()}</Text>
              {done && <View style={{ position: 'absolute', right: -4, bottom: -3, width: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: INK }}><Icon name="check" size={13} color={TONES.mint} /></View>}
            </View>
            <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: planned ? colors.primary : missed ? colors.bronze : 'transparent' }} />
          </Pressable>
        );
      })}
    </View>
  );
};

export default Week;
