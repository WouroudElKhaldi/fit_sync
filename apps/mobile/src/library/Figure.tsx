import { FIGURE_BOX, figureShapes, isMove, phaseAt, type Shape, type Tone } from '@fitsync/shared-types';
import React, { useEffect, useState } from 'react';
import Svg, { Circle, Line, Rect } from 'react-native-svg';
import { INK, ON_TONE, useTheme } from '../theme';
import { useCalm } from '../ui/motion';

const FRAME = 1000 / 30;
const y = (value: number) => FIGURE_BOX.top - value;

/** The animated athlete. Drawn on the phone, so it also moves without internet. */
const Figure: React.FC<{ move: string | null | undefined; equipment?: string | null; still?: boolean; height: number; onTone?: boolean }> = ({ move, equipment, still, height, onTone }) => {
  const { colors } = useTheme();
  const calm = useCalm();
  const [phase, setPhase] = useState(still ? 0.6 : 0);
  const moves = !still && !calm;
  useEffect(() => {
    if (!isMove(move)) return;
    if (!moves) {
      setPhase(0.6);
      return;
    }
    let frame = 0;
    let last = 0;
    const tick = (now: number) => {
      if (now - last >= FRAME) {
        last = now;
        setPhase(phaseAt(move, now));
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [move, moves]);
  if (!isMove(move)) return null;

  const tones: Record<Tone, string> = onTone ? { prop: 'rgba(31,26,43,0.22)', back: 'rgba(31,26,43,0.45)', body: INK, works: ON_TONE.accent, weight: '#ffffff', cable: ON_TONE.quiet } : { prop: colors.isDark ? '#4d4a56' : '#cbc5d8', back: colors.isDark ? '#7a7588' : '#a9a3b8', body: colors.isDark ? '#ece8f5' : '#3b3647', works: colors.primary, weight: '#d69440', cable: colors.faint };
  const draw = (shape: Shape, i: number) => {
    const color = tones[shape.tone];
    if (shape.type === 'line') return <Line key={i} x1={shape.x1} y1={y(shape.y1)} x2={shape.x2} y2={y(shape.y2)} stroke={color} strokeWidth={shape.width} strokeLinecap="round" />;
    if (shape.type === 'rect') return <Rect key={i} x={shape.x} y={y(shape.y + shape.height)} width={shape.width} height={shape.height} rx={shape.r} fill={color} />;
    return <Circle key={i} cx={shape.x} cy={y(shape.y)} r={shape.r} fill={shape.hollow ? 'none' : color} stroke={shape.hollow ? color : undefined} strokeWidth={shape.hollow ? 4 : 0} />;
  };
  return <Svg height={height} width={(height * FIGURE_BOX.width) / FIGURE_BOX.height} viewBox={`${FIGURE_BOX.x} 0 ${FIGURE_BOX.width} ${FIGURE_BOX.height}`}>{figureShapes(move, equipment ?? 'body-only', phase).map(draw)}</Svg>;
};

export default Figure;
