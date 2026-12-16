import { FIGURE_BOX, figureShapes, isMove, phaseAt, VIEWS, viewOf, type Camera, type Shape, type Tone } from '@fitsync/shared-types';
import React, { useEffect, useMemo, useState } from 'react';
import Svg, { Ellipse, Line, Path } from 'react-native-svg';
import { INK, LILAC, ON_TONE, useTheme } from '../theme';
import { useCalm } from '../ui/motion';

const FRAME = 1000 / 30;
type Colours = Record<Tone, string> & { /** The thin line between two limbs */ edge: string };

/** The animated athlete. Drawn on the phone, so it also moves without internet. */
const Figure: React.FC<{ move: string | null | undefined; equipment?: string | null; still?: boolean; height: number; /** Where you look from. Without it: the side that shows this movement best */ camera?: Camera; /** On a lilac block, or light on a dark one */ onTone?: boolean | 'light' }> = ({ move, equipment, still, height, camera, onTone }) => {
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
  const turn = camera?.turn;
  const tilt = camera?.tilt;
  const shapes = useMemo(() => (isMove(move) ? figureShapes(move, equipment ?? 'body-only', phase, turn === undefined || tilt === undefined ? VIEWS[viewOf(move)] : { turn, tilt }) : []), [move, equipment, phase, turn, tilt]);
  if (!isMove(move)) return null;

  const tones: Colours =
    onTone === 'light' ? { floor: 'rgba(255,255,255,0.06)', prop: '#57525f', propTop: '#716b7b', back: '#9a93a8', body: '#f4f2f0', works: '#c3b1ff', weight: '#ffc892', cable: 'rgba(255,255,255,0.5)', edge: '#2a2730' }
    : onTone ? { floor: 'rgba(31,26,43,0.08)', prop: '#8f7fc4', propTop: '#a797da', back: '#5c5175', body: INK, works: ON_TONE.accent, weight: '#ffffff', cable: ON_TONE.quiet, edge: LILAC }
    : colors.isDark ? { floor: 'rgba(255,255,255,0.05)', prop: '#4d4a56', propTop: '#686472', back: '#8d87a0', body: '#ece8f5', works: colors.primary, weight: '#e3a65c', cable: colors.faint, edge: '#1b1a1e' }
    : { floor: 'rgba(59,54,71,0.07)', prop: '#b9b2c9', propTop: '#d3cde0', back: '#8d8699', body: '#3b3647', works: colors.primary, weight: '#d69440', cable: colors.faint, edge: '#ffffff' };
  const draw = (shape: Shape, i: number) => {
    const color = tones[shape.tone];
    if (shape.type === 'line') return <Line key={i} x1={shape.x1} y1={shape.y1} x2={shape.x2} y2={shape.y2} stroke={color} strokeWidth={shape.width} strokeLinecap="round" />;
    if (shape.type === 'ring') return <Ellipse key={i} cx={shape.x} cy={shape.y} rx={shape.rx} ry={shape.ry} fill="none" stroke={color} strokeWidth={shape.width} />;
    return <Path key={i} d={shape.d} fill={color} stroke={shape.tone === 'floor' ? undefined : tones.edge} strokeWidth={shape.tone === 'floor' ? 0 : 1} />;
  };
  return <Svg height={height} width={(height * FIGURE_BOX.width) / FIGURE_BOX.height} viewBox={`${FIGURE_BOX.x} ${FIGURE_BOX.y} ${FIGURE_BOX.width} ${FIGURE_BOX.height}`}>{shapes.map(draw)}</Svg>;
};

export default Figure;
