import { dayKey, STEP_COLORS, weeksBack, type Day } from '@fitsync/shared-types';
import React, { useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import { count } from '../lib/format';
import { useTheme } from '../theme';
import { Text } from '../ui';

const CELL = 17;
const STEP = CELL + 4;
const WEEKS = 53;
const HEIGHT = STEP * 7 - 4;
const longDay = (date: Date) => date.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' });
export const dayText = (day: Day | undefined) => (day ? `${count(day.sets, 'set')}, ${count(day.exercises, 'exercise')}, ${count(Object.keys(day.muscles).length, 'muscle')}` : 'No training');

/** A whole year, one square for each day. The brighter the square, the more was done. */
const Squares: React.FC<{ days: Map<string, Day>; chosen: string | null; onChoose: (key: string | null) => void }> = ({ days, chosen, onChoose }) => {
  const { colors } = useTheme();
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [placed, setPlaced] = useState(false);
  const steps = STEP_COLORS[colors.isDark ? 'dark' : 'light'];
  const today = dayKey(new Date());
  const weeks = useMemo(() => weeksBack(WEEKS), [today]); // eslint-disable-line react-hooks/exhaustive-deps
  const dates = weeks.flat();
  const at = chosen ? dates.findIndex((d) => dayKey(d) === chosen) : -1;
  const last = dates.findIndex((d) => dayKey(d) === today);

  const press = (x: number, y: number) => {
    const date = weeks[Math.floor(x / STEP)]?.[Math.floor(y / STEP)];
    if (!date || dayKey(date) > today) return;
    onChoose(dayKey(date) === chosen ? null : dayKey(date));
  };
  const move = (by: number) => onChoose(dayKey(dates[Math.max(0, Math.min(last, (at < 0 ? last + 1 : at) + by))]));

  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ paddingTop: 20, height: HEIGHT + 20, justifyContent: 'space-between' }}>
          {['M', '', 'W', '', 'F', '', 'S'].map((name, i) => <Text key={i} kind="small" color="quiet" allowFontScaling={false} style={{ fontSize: 12, lineHeight: CELL, height: CELL }}>{name}</Text>)}
        </View>
        <ScrollView ref={scroll} horizontal showsHorizontalScrollIndicator={false} onContentSizeChange={() => { scroll.current?.scrollToEnd({ animated: false }); setPlaced(true); }} style={{ opacity: placed ? 1 : 0 }}>
          <View>
            <View style={{ height: 20 }}>
              {weeks.map((week, i) => {
                const first = week.find((d) => d.getDate() === 1);
                return first && i < WEEKS - 1 && <Text key={i} kind="small" color="quiet" allowFontScaling={false} style={{ position: 'absolute', left: i * STEP, fontSize: 12, lineHeight: 16 }}>{first.toLocaleDateString([], { month: 'short' })}</Text>;
              })}
            </View>
            <Pressable
              accessible
              accessibilityRole="adjustable"
              accessibilityLabel={`${days.size} training days this year`}
              accessibilityValue={{ text: at < 0 ? 'Swipe up or down to hear the days' : `${longDay(dates[at])}: ${dayText(days.get(chosen!))}` }}
              accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
              onAccessibilityAction={(e) => move(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
              onPress={(e) => {
                // In a browser a click has no locationX.
                const { locationX, locationY, offsetX, offsetY } = e.nativeEvent as unknown as Record<string, number | undefined>;
                press(locationX ?? offsetX ?? 0, locationY ?? offsetY ?? 0);
              }}
            >
              <View pointerEvents="none">
                <Svg width={WEEKS * STEP - 4} height={HEIGHT}>
                  {dates.map((date, i) => {
                    const key = dayKey(date);
                    if (key > today) return null;
                    const on = key === chosen;
                    return <Rect key={key} x={Math.floor(i / 7) * STEP + (on ? 1.25 : 0)} y={(i % 7) * STEP + (on ? 1.25 : 0)} width={on ? CELL - 2.5 : CELL} height={on ? CELL - 2.5 : CELL} rx={4.5} fill={steps[days.get(key)?.level ?? 0]} stroke={on ? colors.text : key === today ? colors.quiet : 'none'} strokeWidth={on ? 2.5 : 1} />;
                  })}
                </Svg>
              </View>
            </Pressable>
          </View>
        </ScrollView>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 24 }}>
        <Text kind="small" accessibilityLiveRegion="polite" style={{ flex: 1, ...(at >= 0 && { fontFamily: 'Archivo_700Bold' }) }} color={at < 0 ? 'quiet' : 'text'}>{at < 0 ? 'Tap a day to see it' : `${longDay(dates[at])}: ${dayText(days.get(chosen!))}`}</Text>
        {at < 0 && <Scale />}
      </View>
    </View>
  );
};

/** less ▢▢▢▢▢ more */
export const Scale: React.FC = () => {
  const { colors } = useTheme();
  return (
    <View accessible accessibilityLabel="From less to more" style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      <Text kind="small" color="quiet" style={{ fontSize: 12 }}>less</Text>
      {STEP_COLORS[colors.isDark ? 'dark' : 'light'].map((color) => <View key={color} style={{ width: 13, height: 13, borderRadius: 3.5, backgroundColor: color }} />)}
      <Text kind="small" color="quiet" style={{ fontSize: 12 }}>more</Text>
    </View>
  );
};

export default Squares;
