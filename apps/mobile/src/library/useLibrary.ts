import type { Library } from '@fitsync/shared-types';
import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { readJson, writeJson } from '../lib/store';

const KEY = 'library';
let library: Library | null = null;
let checked = false;
let loading: Promise<void> | null = null;

/** The whole library lives on the phone. It is only downloaded again when the server has a newer one. */
async function load() {
  library ??= await readJson<Library>(KEY);
  if (library && checked) return;
  try {
    const { version } = await api<{ version: string }>('GET', '/exercises/library/version');
    if (library?.version !== version) {
      library = await api<Library>('GET', '/exercises/library');
      await writeJson(KEY, library).catch(() => undefined);
    }
    checked = true;
  } catch (error) {
    if (!library) throw error;
  }
}

export function useLibrary() {
  const [state, setState] = useState<{ library: Library | null; error: string | null }>({ library, error: null });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let current = true;
    loading ??= load().finally(() => {
      loading = null;
    });
    loading.then(
      () => current && setState({ library, error: null }),
      (error: Error) => current && setState({ library, error: error.message }),
    );
    return () => {
      current = false;
    };
  }, [attempt]);
  return { ...state, reload: () => setAttempt((n) => n + 1) };
}
