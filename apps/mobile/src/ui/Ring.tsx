import React from 'react';
import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

/** A thick ring that fills up, with something in the middle. */
const Ring: React.FC<{ size: number; width: number; value: number; color: string; track: string; children?: React.ReactNode }> = ({ size, width, value, color, track, children }) => {
  const r = (size - width) / 2;
  const around = 2 * Math.PI * r;
  const part = Math.max(0, Math.min(1, value));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={width} fill="none" />
        {part > 0 && <Circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={width} fill="none" strokeLinecap="round" strokeDasharray={[around, around]} strokeDashoffset={around * (1 - part)} transform={`rotate(-90 ${size / 2} ${size / 2})`} />}
      </Svg>
      {children}
    </View>
  );
};

export default Ring;
