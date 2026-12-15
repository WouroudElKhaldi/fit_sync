import { FIGURE_BOX, figureShapes, isMove, phaseAt, type Shape, type Tone } from '@fitsync/shared-types';
import React, { useEffect, useRef, useState } from 'react';

const COLOURS: Record<Tone, string> = { prop: 'var(--figure-prop)', back: 'var(--figure-back)', body: 'var(--figure-body)', works: 'var(--color-primary)', weight: '#d69440', cable: 'var(--figure-back)' };
const y = (value: number) => FIGURE_BOX.top - value;

const draw = (shape: Shape, i: number) => {
  const color = COLOURS[shape.tone];
  if (shape.type === 'line') return <line key={i} x1={shape.x1} y1={y(shape.y1)} x2={shape.x2} y2={y(shape.y2)} stroke={color} strokeWidth={shape.width} strokeLinecap="round" />;
  if (shape.type === 'rect') return <rect key={i} x={shape.x} y={y(shape.y + shape.height)} width={shape.width} height={shape.height} rx={shape.r} fill={color} />;
  return shape.hollow ? <circle key={i} cx={shape.x} cy={y(shape.y)} r={shape.r} fill="none" stroke={color} strokeWidth={4} /> : <circle key={i} cx={shape.x} cy={y(shape.y)} r={shape.r} fill={color} />;
};

/** The animated athlete. It only moves while you can see it, and stays still when you asked your computer for less motion. */
const Figure: React.FC<{ move: string | null; equipment?: string | null; still?: boolean; className?: string }> = ({ move, equipment, still, className = '' }) => {
  const ref = useRef<SVGSVGElement>(null);
  const [phase, setPhase] = useState(still ? 0.6 : 0);
  useEffect(() => {
    if (still || !isMove(move) || !ref.current) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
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
    <svg ref={ref} viewBox={`${FIGURE_BOX.x} 0 ${FIGURE_BOX.width} ${FIGURE_BOX.height}`} className={`figure-svg ${className}`} aria-hidden>
      {figureShapes(move, equipment ?? 'body-only', phase).map(draw)}
    </svg>
  );
};

export default Figure;
