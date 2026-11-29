import React, { createContext, useCallback, useContext, useState } from 'react';
import { apiClient } from '../lib/api.ts';
import type { AuthUser } from '../shared/types.ts';

interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  login: (email: string, password: string) => Promise<AuthUser>;
  claimAccount: (email: string, password: string) => Promise<AuthUser>;
  register: (payload: {
    fullName: string;
    email: string;
    password: string;
    companyName: string;
    businessType: string;
    seedSampleData: boolean;
  }) => Promise<AuthUser>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  // Security: session Bearer token and user state live strictly in React memory (never localStorage/sessionStorage).
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);

  const login = useCallback(async (email: string, password: string): Promise<AuthUser> => {
    const res = await apiClient.post<{ token: string; user: AuthUser }>('/api/auth/login', {
      email,
      password,
    });
    setToken(res.token);
    setUser(res.user);
    return res.user;
  }, []);

  const claimAccount = useCallback(async (email: string, password: string): Promise<AuthUser> => {
    const res = await apiClient.post<{ token: string; user: AuthUser }>('/api/auth/claim-account', {
      email,
      password,
    });
    setToken(res.token);
    setUser(res.user);
    return res.user;
  }, []);

  const register = useCallback(
    async (payload: {
      fullName: string;
      email: string;
      password: string;
      companyName: string;
      businessType: string;
      seedSampleData: boolean;
    }): Promise<AuthUser> => {
      const res = await apiClient.post<{ token: string; user: AuthUser }>(
        '/api/auth/register',
        payload
      );
      setToken(res.token);
      setUser(res.user);
      return res.user;
    },
    []
  );

  const logout = useCallback(async () => {
    if (token) {
      try {
        await apiClient.post('/api/auth/logout', {}, token);
      } catch {
        // ignore network errors on logout
      }
    }
    setToken(null);
    setUser(null);
  }, [token]);

  return (
    <AuthContext.Provider value={{ user, token, login, claimAccount, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
