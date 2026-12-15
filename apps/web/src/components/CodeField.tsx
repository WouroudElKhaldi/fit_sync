import React, { useEffect, useState } from 'react';

const WAIT = 30;

export const CodeField: React.FC<{ value: string; onChange: (value: string) => void }> = ({ value, onChange }) => (
  <label className="label">
    Code from the email
    <input className="field text-center !text-xl font-semibold tracking-[0.4em] tabular-nums" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} title="6 digits" value={value} onChange={(e) => onChange(e.target.value.replace(/\D/g, ''))} required autoFocus />
  </label>
);

export const ResendCode: React.FC<{ onResend: () => Promise<unknown> }> = ({ onResend }) => {
  const [seconds, setSeconds] = useState(WAIT);
  const [problem, setProblem] = useState('');
  useEffect(() => {
    if (!seconds) return;
    const timer = setTimeout(() => setSeconds(seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);

  if (seconds) return <>You can ask for a new code in {seconds} seconds.</>;
  return (
    <>
      Nothing arrived?{' '}
      <button type="button" className="font-semibold text-primary hover:underline" onClick={() => onResend().then(() => { setProblem(''); setSeconds(WAIT); }, (e: Error) => setProblem(e.message))}>Send a new code</button>
      {problem && <span role="alert" className="block text-error">{problem}</span>}
    </>
  );
};
