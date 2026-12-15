import React, { useEffect, useState } from 'react';

const TIME = 900;

/** A number that counts up to its value. Read aloud, it is simply the value. */
const CountUp: React.FC<{ value: number; digits?: number }> = ({ value, digits = 0 }) => {
  const [shown, setShown] = useState(() => (matchMedia('(prefers-reduced-motion: reduce)').matches ? value : 0));
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setShown(value);
      return;
    }
    let frame = 0;
    let start = 0;
    const tick = (now: number) => {
      start ||= now;
      const t = Math.min(1, (now - start) / TIME);
      setShown(value * (1 - (1 - t) ** 4));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return <><span aria-hidden>{shown.toLocaleString([], { minimumFractionDigits: digits, maximumFractionDigits: digits })}</span><span className="sr-only">{value}</span></>;
};

export default CountUp;
