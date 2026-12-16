import { isMove, VIEWS, viewOf, type Camera, type ViewName } from '@fitsync/shared-types';
import React, { useEffect, useRef, useState } from 'react';
import Figure, { lessMotion } from './Figure';

const NAMES: Record<ViewName, string> = { angle: 'Angle', side: 'Side', front: 'Front' };

/** The moving figure, seen from where you like: choose a view, or drag the figure to turn it. */
const FigureStage: React.FC<{ move: string; equipment?: string | null }> = ({ move, equipment }) => {
  const best = isMove(move) ? viewOf(move) : 'angle';
  const [view, setView] = useState<ViewName | null>(best);
  const [camera, setCamera] = useState<Camera>(VIEWS[best]);
  const now = useRef(camera);
  const held = useRef<{ x: number; turn: number } | null>(null);
  useEffect(() => {
    now.current = camera;
  }, [camera]);

  // The camera walks to the other side, it does not jump.
  useEffect(() => {
    if (!view) return;
    const [from, to] = [now.current, VIEWS[view]];
    const time = lessMotion() ? 1 : 520;
    let frame = 0;
    const start = performance.now();
    const walk = (at: number) => {
      const t = Math.min(1, Math.max(0, (at - start) / time));
      const ease = 1 - (1 - t) ** 3;
      setCamera({ turn: from.turn + (to.turn - from.turn) * ease, tilt: from.tilt + (to.tilt - from.tilt) * ease });
      if (t < 1) frame = requestAnimationFrame(walk);
    };
    frame = requestAnimationFrame(walk);
    return () => cancelAnimationFrame(frame);
  }, [view]);

  return (
    <div>
      <div
        className="picture relative h-72 w-full cursor-grab touch-pan-y select-none rounded-lg active:cursor-grabbing"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          held.current = { x: e.clientX, turn: now.current.turn };
        }}
        onPointerMove={(e) => {
          if (!held.current || Math.abs(e.clientX - held.current.x) < 4) return;
          setView(null);
          setCamera({ turn: Math.max(-60, Math.min(150, held.current.turn + (e.clientX - held.current.x) * 0.5)), tilt: 12 });
        }}
        onPointerUp={() => (held.current = null)}
        onPointerCancel={() => (held.current = null)}
      >
        <Figure move={move} equipment={equipment} camera={camera} className="h-full" />
        <span className="pointer-events-none absolute bottom-2.5 left-3 text-xs text-on-surface-variant">Drag to turn</span>
      </div>
      <div className="mt-2 grid grid-cols-3 gap-2">
        {(Object.keys(VIEWS) as ViewName[]).map((name) => (
          <button key={name} type="button" aria-pressed={view === name} onClick={() => setView(name)} className="view-choice">
            <Figure still move={move} equipment={equipment} camera={VIEWS[name]} className="h-16" />
            {NAMES[name]}
          </button>
        ))}
      </div>
    </div>
  );
};

export default FigureStage;
