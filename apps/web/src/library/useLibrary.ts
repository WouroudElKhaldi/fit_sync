import type { Library } from '@fitsync/shared-types';
import { useEffect, useState } from 'react';
import { api } from '../lib/api';

let loading: Promise<Library> | null = null;

/** Loaded once for the whole visit. Searching then happens here, without waiting for the server. */
export function useLibrary() {
  const [library, setLibrary] = useState<Library | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let current = true;
    loading ??= api<Library>('GET', '/exercises/library');
    loading.then(
      (found) => current && setLibrary(found),
      (problem: Error) => {
        loading = null;
        if (current) setError(problem.message);
      },
    );
    return () => {
      current = false;
    };
  }, [attempt]);
  const reload = () => {
    loading = null;
    setError(null);
    setAttempt((n) => n + 1);
  };
  return { library, error, reload };
}
