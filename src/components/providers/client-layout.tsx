'use client';

import React from 'react';
import { I18nProvider } from '@/i18n/provider';
import { Toaster } from '@/components/ui/sonner';

export function ClientLayout({ children }: { children: React.ReactNode }) {
  return (
    <I18nProvider initialLocale="bn">
      {children}
      <Toaster />
    </I18nProvider>
  );
}
