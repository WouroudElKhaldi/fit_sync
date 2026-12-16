import React, { useMemo, useRef, useState } from 'react';
import { PanResponder, View } from 'react-native';
import { useTheme } from '../theme';

const KNOB = 30;
const clamp = (n: number) => Math.max(0, Math.min(100, n));

/** 0 to 100, with the finger or with the volume keys of a screen reader. */
const Slider: React.FC<{ label: string; value: number; onChange: (value: number) => void; onDone: (value: number) => void }> = ({ label, value, onChange, onDone }) => {
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const live = useRef({ width, value, onChange, onDone, from: 0 });
  live.current = { ...live.current, width, value, onChange, onDone };
  const pan = useMemo(() => {
    const set = (x: number) => {
      const next = Math.round(clamp((x / Math.max(1, live.current.width - KNOB)) * 100));
      if (next !== live.current.value) live.current.onChange(next);
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        live.current.from = e.nativeEvent.locationX - KNOB / 2;
        set(live.current.from);
      },
      onPanResponderMove: (_, g) => set(live.current.from + g.dx),
      onPanResponderRelease: () => live.current.onDone(live.current.value),
      onPanResponderTerminate: () => live.current.onDone(live.current.value),
    });
  }, []);
  const left = ((width - KNOB) * value) / 100;
  return (
    <View accessible accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{ min: 0, max: 100, now: value }} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => onDone(clamp(value + (e.nativeEvent.actionName === 'increment' ? 10 : -10)))} onLayout={(e) => setWidth(e.nativeEvent.layout.width)} {...pan.panHandlers} style={{ height: 48, justifyContent: 'center' }}>
      <View pointerEvents="none" style={{ height: 10, borderRadius: 5, backgroundColor: colors.raised, overflow: 'hidden' }}><View style={{ height: 10, width: left + KNOB / 2, backgroundColor: colors.primary }} /></View>
      <View pointerEvents="none" style={{ position: 'absolute', left, width: KNOB, height: KNOB, borderRadius: KNOB / 2, backgroundColor: '#ffffff', shadowColor: '#000000', shadowOpacity: 0.25, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 4 }} />
    </View>
  );
};

export default Slider;
