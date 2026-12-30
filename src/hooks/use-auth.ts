'use client';

import { useCallback, useEffect, useState } from 'react';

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

export function useAuth() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [activeDevices, setActiveDevices] = useState<ActiveDevice[]>([]);
  const [loading, setLoading] = useState(true);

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
      return data.user as AuthUser;
    } catch {
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const logout = useCallback(async () => {
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
    setUser(null);
    setActiveDevices([]);
  }, []);

  return { user, activeDevices, loading, refresh, logout };
}
