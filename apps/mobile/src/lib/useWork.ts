import { useCallback, useState } from 'react';

/** Runs something and keeps what to tell the person about it. */
export function useWork() {
  const [note, setNote] = useState<{ text: string; good: boolean } | null>(null);
  const run = useCallback(async (work: () => Promise<unknown>, done?: string) => {
    setNote(null);
    try {
      await work();
      if (done) setNote({ text: done, good: true });
      return true;
    } catch (problem) {
      setNote({ text: (problem as Error).message, good: false });
      return false;
    }
  }, []);
  return { note, run };
}
