import React from 'react';
import { View } from 'react-native';
import { useTheme } from '../theme';
import { IconButton, Text } from './index';

/** A number with a minus and a plus. `jump` is for numbers that go far. */
const Stepper: React.FC<{ label: string; value: number; onChange: (value: number) => void; min?: number; max: number; step?: number; jump?: number; unit?: string }> = ({ label, value, onChange, min = 0, max, step = 1, jump, unit }) => {
  const { colors } = useTheme();
  const go = (by: number) => onChange(Math.max(min, Math.min(max, Math.round((value + by) * 100) / 100)));
  const button = (by: number) => <IconButton size={44} icon={by < 0 ? (jump === -by ? 'keyboard-double-arrow-left' : 'remove') : jump === by ? 'keyboard-double-arrow-right' : 'add'} label={`${label}, ${by < 0 ? 'less' : 'more'}${Math.abs(by) > step ? ` by ${Math.abs(by)}` : ''}`} background={colors.raised} disabled={by < 0 ? value <= min : value >= max} onPress={() => go(by)} />;
  return (
    <View style={{ gap: 6 }}>
      <Text kind="small" color="quiet" style={{ textAlign: 'center' }}>{label}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
        {jump && button(-jump)}
        {button(-step)}
        <Text kind="figure" accessibilityLiveRegion="polite" numberOfLines={1} adjustsFontSizeToFit style={{ width: 104, textAlign: 'center', fontSize: 46, lineHeight: 52 }}>{value}{unit ? <Text color="quiet"> {unit}</Text> : null}</Text>
        {button(step)}
        {jump && button(jump)}
      </View>
    </View>
  );
};

export default Stepper;
