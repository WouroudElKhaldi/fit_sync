import { BODY, type BodyView } from '@fitsync/shared-types';
import React, { memo } from 'react';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { INK, useTheme } from '../theme';

const BOX = { Front: [-50, -10, 734, 1450], Back: [756, -10, 774, 1450] } as const;
const BEHIND = ['triceps', 'upper-back', 'lower-back', 'hamstring', 'gluteal', 'trapezius', 'calves'];
/** The whole body in two lines instead of a hundred: many bodies on one page stay fast. */
const outlineOf = (view: BodyView) => ({ body: BODY[view].filter((p) => p.slug !== 'hair').flatMap((p) => p.d).join(' '), hair: BODY[view].filter((p) => p.slug === 'hair').flatMap((p) => p.d).join(' ') });
const OUTLINE = { Front: outlineOf('femaleFront'), Back: outlineOf('femaleBack') };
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
            <Path d={OUTLINE[view].body} fill={off} />
            <Path d={OUTLINE[view].hair} fill={colors.faint} />
            {BODY[`female${view}` as BodyView].filter((part) => levels[part.slug] > 0).map((part) => <Path key={part.slug} d={part.d.join(' ')} fill={onTone ? INK : colors.primary} fillOpacity={0.3 + Math.min(1, levels[part.slug]) * 0.7} />)}
          </Svg>
        );
      })}
    </View>
  );
};

export default memo(BodyMap);
