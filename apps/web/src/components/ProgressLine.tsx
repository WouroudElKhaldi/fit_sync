import React from 'react';
import { fullDate } from '../lib/format';

interface Point { date: string; value: number }

const WIDTH = 600;
const HEIGHT = 160;

/** A line from real measurements only. Points are placed by date, so a gap in time looks like a gap. */
const ProgressLine: React.FC<{ points: Point[]; unit: string }> = ({ points, unit }) => {
  const at = points.map((p) => new Date(p.date).getTime());
  const values = points.map((p) => p.value);
  const [from, to] = [Math.min(...at), Math.max(...at)];
  const [low, high] = [Math.min(...values) - 1, Math.max(...values) + 1];
  const xy = points.map((p, i) => ({
    x: to === from ? WIDTH / 2 : ((at[i] - from) / (to - from)) * WIDTH,
    y: HEIGHT - ((p.value - low) / (high - low)) * HEIGHT,
  }));
  const first = points[0];
  const last = points[points.length - 1];
  const change = last.value - first.value;

  return (
    <figure>
      <svg viewBox={`-6 -6 ${WIDTH + 12} ${HEIGHT + 12}`} className="h-40 w-full" preserveAspectRatio="none" role="img" aria-label={`From ${first.value} to ${last.value} ${unit}`}>
        {[0, 0.5, 1].map((level) => <line key={level} x1={0} x2={WIDTH} y1={HEIGHT * level} y2={HEIGHT * level} stroke="var(--color-outline-variant)" vectorEffect="non-scaling-stroke" />)}
        <polyline points={xy.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke="var(--color-primary)" strokeWidth={2.5} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        {xy.map((p, i) => (
          <line key={points[i].date} x1={p.x} x2={p.x} y1={p.y} y2={p.y} stroke="var(--color-primary)" strokeWidth={9} strokeLinecap="round" vectorEffect="non-scaling-stroke">
            <title>{`${fullDate(points[i].date)}: ${points[i].value} ${unit}`}</title>
          </line>
        ))}
      </svg>
      <figcaption className="mt-3 flex justify-between gap-4 text-xs text-on-surface-variant">
        <span>{fullDate(first.date)}: {first.value} {unit}</span>
        <span className="font-semibold text-on-surface">{change > 0 ? '+' : ''}{change.toFixed(1)} {unit}</span>
        <span>{fullDate(last.date)}: {last.value} {unit}</span>
      </figcaption>
    </figure>
  );
};

export default ProgressLine;
