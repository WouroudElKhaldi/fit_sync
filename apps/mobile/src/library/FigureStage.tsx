import { isMove, VIEWS, viewOf, type Camera, type ViewName } from '@fitsync/shared-types';
import React, { useEffect, useRef, useState } from 'react';
import { PanResponder, Pressable, View } from 'react-native';
import { INK, LILAC, useTheme } from '../theme';
import { Text } from '../ui';
import { useCalm } from '../ui/motion';
import Figure from './Figure';

const NAMES: Record<ViewName, string> = { angle: 'Angle', side: 'Side', front: 'Front' };

/** The moving figure, seen from where you like: tap a view, or drag the figure to turn it. */
const FigureStage: React.FC<{ move: string; equipment?: string | null }> = ({ move, equipment }) => {
  const { colors } = useTheme();
  const calm = useCalm();
  const best = isMove(move) ? viewOf(move) : 'angle';
  const [view, setView] = useState<ViewName | null>(best);
  const [camera, setCamera] = useState<Camera>(VIEWS[best]);
  const now = useRef(camera);
  now.current = camera;

  // The camera walks to the other side, it does not jump.
  useEffect(() => {
    if (!view) return;
    const [from, to] = [now.current, VIEWS[view]];
    if (calm) {
      setCamera(to);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const walk = (time: number) => {
      const t = Math.min(1, Math.max(0, (time - start) / 520));
      const ease = 1 - (1 - t) ** 3;
      setCamera({ turn: from.turn + (to.turn - from.turn) * ease, tilt: from.tilt + (to.tilt - from.tilt) * ease });
      if (t < 1) frame = requestAnimationFrame(walk);
    };
    frame = requestAnimationFrame(walk);
    return () => cancelAnimationFrame(frame);
  }, [view, calm]);
  useEffect(() => setView(best), [best]);

  const start = useRef(camera);
  const drag = useRef(
    PanResponder.create({
      // Only sideways: up and down still scrolls the page.
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy) * 1.4,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        start.current = now.current;
        setView(null);
      },
      onPanResponderMove: (_, g) => setCamera({ turn: Math.max(-60, Math.min(150, start.current.turn + g.dx * 0.6)), tilt: 12 }),
    }),
  ).current;

  return (
    <View style={{ gap: 10 }}>
      <View {...drag.panHandlers} accessible accessibilityLabel="Moving figure of the exercise. Drag sideways to turn it." style={{ alignItems: 'center', borderRadius: 28, paddingVertical: 8, backgroundColor: LILAC, overflow: 'hidden' }}>
        <Figure onTone move={move} equipment={equipment} height={290} camera={camera} />
        <Text kind="small" color={INK} style={{ position: 'absolute', left: 16, bottom: 12, opacity: 0.6 }}>Drag to turn</Text>
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {(Object.keys(VIEWS) as ViewName[]).map((name) => (
          <Pressable key={name} onPress={() => setView(name)} accessibilityRole="button" accessibilityLabel={`${NAMES[name]} view`} accessibilityState={{ selected: view === name }} style={{ flex: 1, alignItems: 'center', borderRadius: 20, paddingTop: 4, paddingBottom: 8, backgroundColor: colors.raised, borderWidth: 1.5, borderColor: view === name ? colors.primary : 'transparent' }}>
            <Figure still move={move} equipment={equipment} height={84} camera={VIEWS[name]} />
            <Text kind="small" color={view === name ? 'primary' : 'quiet'}>{NAMES[name]}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
};

export default FigureStage;
