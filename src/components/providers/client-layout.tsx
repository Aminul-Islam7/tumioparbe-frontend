'use client';

import React from 'react';
import { I18nProvider } from '@/i18n/provider';
import type { Locale } from '@/i18n/types';
import { AuthProvider, type AuthUser } from '@/hooks/use-auth';
import { Toaster } from '@/components/ui/sonner';
import { AnalyticsTracker } from '@/components/providers/analytics-tracker';

export function ClientLayout({
  children,
  initialLocale = 'en',
  initialUser = null,
}: {
  children: React.ReactNode;
  initialLocale?: Locale;
  initialUser?: AuthUser | null;
}) {
  return (
    <AuthProvider initialUser={initialUser}>
      <I18nProvider initialLocale={initialLocale}>
        <AnalyticsTracker />
        {children}
        <Toaster />
      </I18nProvider>
    </AuthProvider>
  );
}
