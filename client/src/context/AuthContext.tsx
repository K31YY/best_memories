import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import authService from '../services/authService';
import { AUTH_EXPIRED_EVENT } from '../services/api';
import type { CoupleSettings, User } from '../types';

type AuthStatus = 'loading' | 'authenticated' | 'guest';

interface AuthContextValue {
  status: AuthStatus;
  user: User | null;
  settings: CoupleSettings | null;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
  applySettings: (settings: CoupleSettings) => void;
  applyUser: (user: User) => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [user, setUser] = useState<User | null>(null);
  const [settings, setSettings] = useState<CoupleSettings | null>(null);

  const bootstrap = useCallback(async () => {
    /** A 429 / 5xx / offline blip must not sign the couple out — retry briefly first. */
    const sessionWithRetry = async (attempts: number) => {
      try {
        return await authService.session();
      } catch (error) {
        const status = (error as { response?: { status?: number } })?.response?.status;
        const transient = !status || status === 429 || status >= 500;
        if (attempts > 1 && transient) {
          await new Promise((resolve) => setTimeout(resolve, 700));
          return sessionWithRetry(attempts - 1);
        }
        throw error;
      }
    };

    try {
      const session = await sessionWithRetry(3);
      if (session.authenticated && session.user) {
        setUser(session.user);
        setSettings(session.settings ?? null);
        setStatus('authenticated');
        return;
      }
      // Guests still get the couple profile: names, dates and hero photo are public.
      setUser(null);
      setSettings(session.settings ?? null);
      setStatus('guest');
    } catch {
      setUser(null);
      setSettings(null);
      setStatus('guest');
    }
  }, []);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  useEffect(() => {
    const handleExpired = () => {
      // Keep the public couple profile so the site still reads correctly after expiry.
      setUser(null);
      setStatus('guest');
    };
    window.addEventListener(AUTH_EXPIRED_EVENT, handleExpired);
    return () => window.removeEventListener(AUTH_EXPIRED_EVENT, handleExpired);
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const result = await authService.login(email, password);
    setUser(result.user);
    if (result.settings) {
      setSettings(result.settings);
    } else {
      const { settings: coupleProfile } = await authService.me();
      setSettings(coupleProfile);
    }
    setStatus('authenticated');
  }, []);

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } finally {
      setUser(null);
      setStatus('guest');
    }
  }, []);

  const refresh = useCallback(async () => {
    const { user: profile, settings: coupleProfile } = await authService.me();
    setUser(profile);
    setSettings(coupleProfile);
    setStatus('authenticated');
  }, []);

  const applySettings = useCallback((next: CoupleSettings) => setSettings(next), []);
  const applyUser = useCallback((next: User) => setUser(next), []);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      settings,
      isAuthenticated: status === 'authenticated',
      login,
      logout,
      refresh,
      applySettings,
      applyUser,
    }),
    [status, user, settings, login, logout, refresh, applySettings, applyUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside an AuthProvider');
  return context;
}

export default AuthContext;
