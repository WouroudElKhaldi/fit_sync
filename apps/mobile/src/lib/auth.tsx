import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, loadToken, saveToken, whenReached, whenSignedOut } from './api';
import { closeOffline, openOffline, setOnline, watchConnection } from './offline';
import { clearCache } from './store';
import type { User } from './types';

const USER_KEY = 'fitsync_user';

interface Auth {
  user: User | null;
  ready: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => void;
  updateUser: (changes: Partial<User>) => void;
}
const AuthContext = createContext<Auth | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);

  // Signed out by the server: workouts that were not sent yet stay here for the next sign-in.
  const forget = useCallback((discard = false) => {
    closeOffline(discard);
    void clearCache();
    setUser(null);
    void saveToken(null);
    void AsyncStorage.removeItem(USER_KEY);
  }, []);

  useEffect(() => {
    whenSignedOut(() => forget());
    whenReached(setOnline);
    Promise.all([loadToken(), AsyncStorage.getItem(USER_KEY)])
      .then(([token, saved]) => {
        if (token && saved) setUser(JSON.parse(saved) as User);
      })
      .catch(() => forget())
      .finally(() => setReady(true));
  }, [forget]);

  const id = user?.id;
  useEffect(() => {
    if (!id) return;
    void openOffline(id);
    return watchConnection();
  }, [id]);

  const keep = useCallback((next: User) => {
    setUser(next);
    void AsyncStorage.setItem(USER_KEY, JSON.stringify(next));
  }, []);

  const value = useMemo<Auth>(
    () => ({
      user,
      ready,
      signIn: async (email, password) => {
        const result = await api<{ token: string; user: User }>('POST', '/auth/login', { email: email.trim(), password });
        await saveToken(result.token);
        keep(result.user);
      },
      signOut: () => {
        // The server needs the token, so it is told before we forget it.
        void api('POST', '/auth/logout').catch(() => null);
        forget(true);
      },
      updateUser: (changes) => user && keep({ ...user, ...changes }),
    }),
    [user, ready, keep, forget],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth(): Auth {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error('useAuth must be used inside AuthProvider');
  return auth;
}

/** For screens you can only reach after signing in. */
export function useUser(): User {
  const { user } = useAuth();
  // During sign-out the screens are still there for a moment.
  return user ?? { id: '', email: '', username: '', fullName: ' ', role: 'USER' };
}
