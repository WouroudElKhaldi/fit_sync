import React from 'react';
import { Pressable, Switch, View } from 'react-native';
import { useTheme } from '../theme';
import { Text } from './index';

/** A whole row that turns something on or off. */
const Toggle: React.FC<{ label: string; note?: string; value: boolean; onChange: (value: boolean) => void }> = ({ label, note, value, onChange }) => {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="switch" accessibilityLabel={label} accessibilityState={{ checked: value }} onPress={() => onChange(!value)} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 52 }}>
      <View style={{ flex: 1 }}><Text kind="strong">{label}</Text>{!!note && <Text kind="small" color="quiet">{note}</Text>}</View>
      <View pointerEvents="none"><Switch accessible={false} value={value} trackColor={{ false: colors.isDark ? '#4a4753' : '#c9c4d4', true: colors.isDark ? '#8d75e0' : '#7150d6' }} thumbColor="#ffffff" /></View>
    </Pressable>
  );
};

export default Toggle;
