import { BODY, type BodyView } from '@fitsync/shared-types';
import React, { memo } from 'react';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { INK, useTheme } from '../theme';

const BOX = { Front: [-50, -10, 734, 1450], Back: [756, -10, 774, 1450] } as const;
const BEHIND = ['triceps', 'upper-back', 'lower-back', 'hamstring', 'gluteal', 'trapezius', 'calves'];
/** The side where you see these parts best. */
export const sideOf = (parts: string[]) => (parts.some((p) => BEHIND.includes(p)) ? 'Back' : 'Front');

/** `levels` says how strongly each part lights up, from 0 to 1. */
const BodyMap: React.FC<{ levels: Record<string, number>; label: string; height: number; side?: 'Front' | 'Back'; /** On a lilac block */ onTone?: boolean }> = ({ levels, label, height, side, onTone }) => {
  const { colors } = useTheme();
  const off = onTone ? 'rgba(31,26,43,0.22)' : colors.isDark ? '#45424d' : '#d3cede';
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={{ flexDirection: 'row', justifyContent: 'center', gap: 14 }}>
      {(side ? [side] : (['Front', 'Back'] as const)).map((view) => {
        const [, , width, tall] = BOX[view];
        return (
          <Svg key={view} height={height} width={(height * width) / tall} viewBox={BOX[view].join(' ')}>
            {BODY[`female${view}` as BodyView].flatMap((part) => {
              const level = levels[part.slug] ?? 0;
              return part.d.flatMap((d, i) => [
                <Path key={part.slug + i} d={d} fill={part.slug === 'hair' ? colors.faint : off} />,
                ...(level > 0 ? [<Path key={`${part.slug}${i}on`} d={d} fill={onTone ? INK : colors.primary} fillOpacity={0.3 + Math.min(1, level) * 0.7} />] : []),
              ]);
            })}
          </Svg>
        );
      })}
    </View>
  );
};

export default memo(BodyMap);
