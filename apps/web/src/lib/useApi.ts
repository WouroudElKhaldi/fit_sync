import { useCallback, useEffect, useState } from 'react';
import { api } from './api';

/** Loads something when the page opens. `reload` asks again, `setData` changes it on screen at once. */
export function useApi<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!path) return;
    let current = true;
    setError(null);
    api<T>('GET', path)
      .then((result) => current && setData(result))
      .catch((problem: Error) => current && setError(problem.message));
    return () => {
      current = false;
    };
  }, [path, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { data, error, loading: !data && !error, reload, setData };
}
