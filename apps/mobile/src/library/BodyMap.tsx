import { BODY, STEP_COLORS, type BodyView } from '@fitsync/shared-types';
import React, { memo } from 'react';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { INK, useTheme } from '../theme';

const BOX = { Front: [-50, -10, 734, 1450], Back: [756, -10, 774, 1450] } as const;
const BEHIND = ['triceps', 'upper-back', 'lower-back', 'hamstring', 'gluteal', 'trapezius', 'calves'];
/** Shapes in one line. Some start from where the last one ended, so each begins again at zero. */
const join = (shapes: string[]) => shapes.map((d) => `M0 0${d}`).join(' ');
/** The whole body in two lines instead of a hundred: many bodies on one page stay fast. */
const outlineOf = (view: BodyView) => ({ body: join(BODY[view].filter((p) => p.slug !== 'hair').flatMap((p) => p.d)), hair: join(BODY[view].filter((p) => p.slug === 'hair').flatMap((p) => p.d)) });
const OUTLINE = { Front: outlineOf('femaleFront'), Back: outlineOf('femaleBack') };
/** The side where you see these parts best. */
export const sideOf = (parts: string[]) => (parts.some((p) => BEHIND.includes(p)) ? 'Back' : 'Front');

/** `levels` says how strongly each part lights up: 0 is not trained, 4 is the most. */
const BodyMap: React.FC<{ levels: Record<string, number>; label: string; height: number; side?: 'Front' | 'Back'; /** On a lilac block */ onTone?: boolean; /** On something that is always dark */ onDark?: boolean }> = ({ levels, label, height, side, onTone, onDark }) => {
  const { colors } = useTheme();
  const dark = onDark ?? colors.isDark;
  const off = onTone ? 'rgba(31,26,43,0.22)' : onDark ? '#7b739a' : dark ? '#6c677d' : '#d9d4e3';
  const steps = STEP_COLORS[dark ? 'dark' : 'light'];
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={{ flexDirection: 'row', justifyContent: 'center', gap: 14 }}>
      {(side ? [side] : (['Front', 'Back'] as const)).map((view) => {
        const [, , width, tall] = BOX[view];
        return (
          <Svg key={view} height={height} width={(height * width) / tall} viewBox={BOX[view].join(' ')}>
            <Path d={OUTLINE[view].body} fill={off} />
            <Path d={OUTLINE[view].hair} fill={onDark ? '#a29bb8' : colors.faint} />
            {BODY[`female${view}` as BodyView].filter((part) => levels[part.slug] > 0).map((part) => <Path key={part.slug} d={join(part.d)} fill={onTone ? INK : steps[levels[part.slug]]} />)}
          </Svg>
        );
      })}
    </View>
  );
};

export default memo(BodyMap);
