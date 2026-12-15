import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useRef, useState } from 'react';
import { api } from './api';
import { readCache, writeCache } from './store';

/** Loads something every time the screen comes back into view. Until then, and without internet, you see the last answer. */
export function useApi<T>(path: string | null) {
  const [state, setState] = useState<{ path: string | null; data: T | null; error: string | null }>({ path, data: null, error: null });
  const [refreshing, setRefreshing] = useState(false);
  const latest = useRef(0);

  const reload = useCallback(async () => {
    if (!path) return;
    const run = ++latest.current;
    void readCache<T>(path).then((saved) => {
      if (saved) setState((before) => (before.path === path && before.data ? before : { path, data: saved, error: null }));
    });
    try {
      const data = await api<T>('GET', path);
      void writeCache(path, data);
      if (run === latest.current) setState({ path, data, error: null });
    } catch (problem) {
      if (run === latest.current) setState((before) => ({ path, data: before.path === path ? before.data : null, error: (problem as Error).message }));
    }
  }, [path]);

  useFocusEffect(
    useCallback(() => {
      void reload();
      return () => {
        latest.current++;
      };
    }, [reload]),
  );

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  }, [reload]);
  const setData = useCallback((change: (data: T | null) => T | null) => setState((before) => ({ ...before, data: change(before.data) })), []);

  const data = state.path === path ? state.data : null;
  return { data, error: data ? null : state.error, refreshing, refresh, reload, setData };
}
