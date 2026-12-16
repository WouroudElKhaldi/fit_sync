import React from 'react';
import { View } from 'react-native';
import { startOfDay } from '../lib/format';
import type { Plan } from '../lib/types';
import { INK, TONES, useTheme } from '../theme';
import { Icon, Text } from '../ui';
import { stateOf } from './plans';

/** Monday to Sunday: what is done, what is planned, where you are. */
const Week: React.FC<{ plans: Plan[] }> = ({ plans }) => {
  const { colors } = useTheme();
  const today = new Date();
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
      {Array.from({ length: 7 }, (_, i) => {
        const date = new Date(today);
        date.setDate(today.getDate() - ((today.getDay() + 6) % 7) + i);
        const start = startOfDay(date);
        const done = plans.some((p) => p.session?.completedAt && startOfDay(p.session.completedAt) === start);
        const planned = plans.some((p) => stateOf(p) !== 'done' && p.scheduledDate && startOfDay(p.scheduledDate) === start && start >= startOfDay(today));
        const now = start === startOfDay(today);
        const note = [done && 'trained', planned && 'workout planned'].filter(Boolean).join(', ');
        return (
          <View key={i} accessible accessibilityLabel={`${date.toLocaleDateString([], { weekday: 'long' })}${now ? ', today' : ''}${note ? `, ${note}` : ''}`} style={{ alignItems: 'center', gap: 6 }}>
            <Text kind="small" color={now ? 'text' : 'quiet'} style={now && { fontFamily: 'Archivo_700Bold' }}>{date.toLocaleDateString([], { weekday: 'narrow' })}</Text>
            <View style={{ width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: done ? TONES.mint : colors.card, borderWidth: now ? 2.5 : 0, borderColor: colors.primary }}>
              {done ? <Icon name="check" size={22} color={INK} /> : <Text kind="strong" color={planned || now ? 'text' : 'faint'}>{date.getDate()}</Text>}
            </View>
            <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: planned ? colors.primary : 'transparent' }} />
          </View>
        );
      })}
    </View>
  );
};

export default Week;
