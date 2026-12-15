import React, { createContext, useContext, useEffect, useState } from 'react';
import { api, SIGNED_OUT, TOKEN_KEY, USER_KEY } from '../lib/api';

export interface UserProfile {
  id: string;
  email: string;
  username: string;
  fullName: string;
  role: 'USER' | 'TRAINER' | 'ADMIN';
  isVerified: boolean;
  createdAt?: string;
  updatedAt?: string;
  bio?: string;
  avatar?: string;
  weightUnit?: 'KG' | 'LB';
  lengthUnit?: 'CM' | 'IN';
}

interface AuthContextType {
  user: UserProfile | null;
  token: string | null;
  login: (email: string, password: string) => Promise<any>;
  register: (payload: any) => Promise<any>;
  verifyEmail: (email: string, code: string) => Promise<any>;
  sendVerificationCode: (email: string) => Promise<any>;
  forgotPassword: (email: string) => Promise<any>;
  resetPassword: (payload: any) => Promise<any>;
  logout: () => void;
  updateUserLocal: (updatedUser: UserProfile) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const savedUser = (): UserProfile | null => {
  try {
    return localStorage.getItem(TOKEN_KEY) ? JSON.parse(localStorage.getItem(USER_KEY) ?? 'null') : null;
  } catch {
    return null;
  }
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(savedUser);
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(TOKEN_KEY));

  const forget = () => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setToken(null);
    setUser(null);
  };

  useEffect(() => {
    window.addEventListener(SIGNED_OUT, forget);
    return () => window.removeEventListener(SIGNED_OUT, forget);
  }, []);

  const login = async (email: string, password: string) => {
    const data = await api<{ token: string; user: UserProfile }>('POST', '/auth/login', { email, password });
    localStorage.setItem(TOKEN_KEY, data.token);
    localStorage.setItem(USER_KEY, JSON.stringify(data.user));
    setToken(data.token);
    setUser(data.user);
    return data;
  };

  const register = (payload: unknown) => api('POST', '/auth/register', payload);
  const verifyEmail = (email: string, code: string) => api('POST', '/auth/verify', { email, code });
  const sendVerificationCode = (email: string) => api('POST', '/auth/send-verification', { email });
  const forgotPassword = (email: string) => api('POST', '/auth/forgot-password', { email });
  const resetPassword = (payload: unknown) => api('POST', '/auth/reset-password', payload);

  const logout = () => {
    // Tell the server first: it needs the token we are about to delete.
    void api('POST', '/auth/logout').catch(() => null);
    forget();
  };

  const updateUserLocal = (updatedUser: UserProfile) => {
    localStorage.setItem(USER_KEY, JSON.stringify(updatedUser));
    setUser(updatedUser);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        login,
        register,
        verifyEmail,
        sendVerificationCode,
        forgotPassword,
        resetPassword,
        logout,
        updateUserLocal,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
