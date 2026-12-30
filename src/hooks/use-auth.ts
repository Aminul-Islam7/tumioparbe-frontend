'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

export interface AuthUser {
  id: string;
  name: string;
  phone: string;
  phoneVerified: boolean;
  contactEmail: string | null;
  district: string | null;
  facebookProfile: string | null;
  role: 'user' | 'teacher' | 'admin';
  accountType: 'parent' | 'self';
  maxDevices: number | null;
  preferredLang: 'bn' | 'en';
}

export interface ActiveDevice {
  id: string;
  deviceLabel: string;
  isCurrent: boolean;
  createdAt: string;
  lastActiveAt: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  activeDevices: ActiveDevice[];
  loading: boolean;
  setUser: (user: AuthUser | null) => void;
  refresh: () => Promise<AuthUser | null>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({
  children,
  initialUser = null,
}: {
  children: React.ReactNode;
  initialUser?: AuthUser | null;
}) {
  const [user, setUser] = useState<AuthUser | null>(initialUser);
  const [activeDevices, setActiveDevices] = useState<ActiveDevice[]>([]);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/me', { credentials: 'include' });
      if (!res.ok) {
        setUser(null);
        setActiveDevices([]);
        return null;
      }
      const data = await res.json();
      setUser(data.user ?? null);
      setActiveDevices(data.activeDevices ?? []);
      return (data.user as AuthUser) ?? null;
    } catch {
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
    setUser(null);
    setActiveDevices([]);
  }, []);

  return React.createElement(
    AuthContext.Provider,
    { value: { user, activeDevices, loading, setUser, refresh, logout } },
    children
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  const [fallbackUser, setFallbackUser] = useState<AuthUser | null>(null);
  const [fallbackDevices, setFallbackDevices] = useState<ActiveDevice[]>([]);
  const [fallbackLoading, setFallbackLoading] = useState(!ctx);

  const fallbackRefresh = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/me', { credentials: 'include' });
      if (!res.ok) {
        setFallbackUser(null);
        setFallbackDevices([]);
        return null;
      }
      const data = await res.json();
      setFallbackUser(data.user ?? null);
      setFallbackDevices(data.activeDevices ?? []);
      return (data.user as AuthUser) ?? null;
    } catch {
      setFallbackUser(null);
      return null;
    } finally {
      setFallbackLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!ctx) {
      void fallbackRefresh();
    }
  }, [ctx, fallbackRefresh]);

  const fallbackLogout = useCallback(async () => {
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
    setFallbackUser(null);
    setFallbackDevices([]);
  }, []);

  if (ctx) return ctx;

  return {
    user: fallbackUser,
    activeDevices: fallbackDevices,
    loading: fallbackLoading,
    setUser: setFallbackUser,
    refresh: fallbackRefresh,
    logout: fallbackLogout,
  };
}
