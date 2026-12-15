'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { apiRequest } from '@/lib/api/client';
import { ApiError } from '@/lib/api/errors';
import type { ListMeta, SessionUser } from '@/types/api';

type Session = { accessToken: string; user: SessionUser };
type Status = 'loading' | 'anonymous' | 'authenticated';

type OtpRequestResult = { mobile: string; expiresInSec: number; resendInSec: number; devOtp?: string };
type VerifyInput = { mobile: string; otp: string; role?: 'worker' | 'employer'; preferredLanguage?: string };
type SessionResponse = { accessToken: string; user: SessionUser; isNewUser?: boolean };

type AuthValue = {
  status: Status;
  user: SessionUser | null;
  requestOtp: (mobile: string) => Promise<OtpRequestResult>;
  verifyOtp: (input: VerifyInput) => Promise<SessionResponse>;
  logout: () => Promise<void>;
  authRequest: <T>(path: string, options?: { method?: string; body?: unknown }) => Promise<T>;
  authList: <T>(path: string) => Promise<{ data: T; meta: ListMeta }>;
};

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [status, setStatus] = useState<Status>('loading');
  const refreshing = useRef<Promise<Session | null> | null>(null);
  const sessionRef = useRef<Session | null>(null);

  const apply = useCallback((next: Session | null) => {
    sessionRef.current = next;
    setSession(next);
    setStatus(next ? 'authenticated' : 'anonymous');
  }, []);

  const refresh = useCallback(() => {
    if (!refreshing.current) {
      refreshing.current = apiRequest<SessionResponse>('/auth/refresh', { method: 'POST' })
        .then(({ data }) => {
          const next = { accessToken: data.accessToken, user: data.user };
          apply(next);
          return next;
        })
        .catch(() => {
          apply(null);
          return null;
        })
        .finally(() => {
          refreshing.current = null;
        });
    }
    return refreshing.current;
  }, [apply]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const requestOtp = useCallback(async (mobile: string) => {
    const { data } = await apiRequest<OtpRequestResult>('/auth/otp/request', { method: 'POST', body: { mobile } });
    return data;
  }, []);

  const verifyOtp = useCallback(
    async (input: VerifyInput) => {
      const { data } = await apiRequest<SessionResponse>('/auth/otp/verify', { method: 'POST', body: input });
      apply({ accessToken: data.accessToken, user: data.user });
      return data;
    },
    [apply],
  );

  const logout = useCallback(async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } finally {
      apply(null);
    }
  }, [apply]);

  const authCall = useCallback(
    async <T,>(path: string, options: { method?: string; body?: unknown } = {}) => {
      let current = sessionRef.current || (await refresh());
      if (!current) throw new ApiError(401, 'UNAUTHENTICATED', 'Please log in');
      try {
        return await apiRequest<T>(path, { ...options, token: current.accessToken });
      } catch (err) {
        if (!(err instanceof ApiError) || err.code !== 'TOKEN_EXPIRED') throw err;
        current = await refresh();
        if (!current) throw new ApiError(401, 'SESSION_EXPIRED', 'Please log in again');
        return apiRequest<T>(path, { ...options, token: current.accessToken });
      }
    },
    [refresh],
  );

  const authRequest = useCallback(
    async <T,>(path: string, options: { method?: string; body?: unknown } = {}) => (await authCall<T>(path, options)).data,
    [authCall],
  );

  const authList = useCallback(
    async <T,>(path: string) => {
      const { data, meta } = await authCall<T>(path);
      return { data, meta: meta as ListMeta };
    },
    [authCall],
  );

  const value = useMemo<AuthValue>(
    () => ({ status, user: session?.user ?? null, requestOtp, verifyOtp, logout, authRequest, authList }),
    [status, session, requestOtp, verifyOtp, logout, authRequest, authList],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}
