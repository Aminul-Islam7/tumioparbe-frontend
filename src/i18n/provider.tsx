'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import type { Dictionary, Locale } from './types';
import { bn } from './bn';
import { en } from './en';

const STORAGE_KEY = 'tp_locale';

const dictionaries: Record<Locale, Dictionary> = {
  bn,
  en,
};

interface I18nContextValue {
  locale: Locale;
  t: Dictionary;
  setLocale: (next: Locale) => void;
  toggleLocale: () => void;
}

const I18nContext = createContext<I18nContextValue>({
  locale: 'en',
  t: en,
  setLocale: () => {},
  toggleLocale: () => {},
});

export function I18nProvider({
  children,
  initialLocale = 'en',
}: {
  children: React.ReactNode;
  initialLocale?: Locale;
}) {
  const [locale, setLocaleState] = useState<Locale>(initialLocale);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY) as Locale | null;
      if (saved === 'bn' || saved === 'en') {
        setLocaleState(saved);
        document.cookie = `tp_locale=${saved}; path=/; max-age=31536000; samesite=lax`;
        document.documentElement.lang = saved;
      } else {
        document.cookie = `tp_locale=${initialLocale}; path=/; max-age=31536000; samesite=lax`;
        document.documentElement.lang = initialLocale;
      }
    } catch {
      document.documentElement.lang = initialLocale;
    }
  }, [initialLocale]);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
      document.cookie = `tp_locale=${next}; path=/; max-age=31536000; samesite=lax`;
      document.documentElement.lang = next;
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleLocale = useCallback(() => {
    setLocale(locale === 'bn' ? 'en' : 'bn');
  }, [locale, setLocale]);

  return (
    <I18nContext.Provider
      value={{
        locale,
        t: dictionaries[locale],
        setLocale,
        toggleLocale,
      }}
    >
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n() {
  return useContext(I18nContext);
}
