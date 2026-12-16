import { FIGURE_BOX, figureShapes, isMove, phaseAt, VIEWS, viewOf, type Camera, type Shape, type Tone } from '@fitsync/shared-types';
import React, { useEffect, useRef, useState } from 'react';

const COLOURS: Record<Tone, string> = { floor: 'var(--figure-ground)', prop: 'var(--figure-prop)', propTop: 'var(--figure-prop-top)', back: 'var(--figure-back)', body: 'var(--figure-body)', works: 'var(--color-primary)', weight: '#d69440', cable: 'var(--figure-back)' };

const draw = (shape: Shape, i: number) => {
  const color = COLOURS[shape.tone];
  if (shape.type === 'line') return <line key={i} x1={shape.x1} y1={shape.y1} x2={shape.x2} y2={shape.y2} stroke={color} strokeWidth={shape.width} strokeLinecap="round" />;
  if (shape.type === 'ring') return <ellipse key={i} cx={shape.x} cy={shape.y} rx={shape.rx} ry={shape.ry} fill="none" stroke={color} strokeWidth={shape.width} />;
  return <path key={i} d={shape.d} fill={color} stroke={shape.tone === 'floor' ? 'none' : 'var(--figure-edge)'} strokeWidth={1} />;
};
export const lessMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The animated athlete. It only moves while you can see it, and stays still when you asked your computer for less motion. */
const Figure: React.FC<{ move: string | null; equipment?: string | null; still?: boolean; camera?: Camera; className?: string }> = ({ move, equipment, still, camera, className = '' }) => {
  const ref = useRef<SVGSVGElement>(null);
  const [phase, setPhase] = useState(still ? 0.6 : 0);
  useEffect(() => {
    if (still || !isMove(move) || !ref.current) return;
    if (lessMotion()) {
      setPhase(0.6);
      return;
    }
    let frame = 0;
    const tick = (time: number) => {
      setPhase(phaseAt(move, time));
      frame = requestAnimationFrame(tick);
    };
    const seen = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      if (entry.isIntersecting) frame = requestAnimationFrame(tick);
    });
    seen.observe(ref.current);
    return () => {
      seen.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [move, still]);
  if (!isMove(move)) return null;
  return (
    <svg ref={ref} viewBox={`${FIGURE_BOX.x} ${FIGURE_BOX.y} ${FIGURE_BOX.width} ${FIGURE_BOX.height}`} className={`figure-svg ${className}`} aria-hidden>
      {figureShapes(move, equipment ?? 'body-only', phase, camera ?? VIEWS[viewOf(move)]).map(draw)}
    </svg>
  );
};

export default Figure;
