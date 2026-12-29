'use client';

import React from 'react';
import { Languages } from 'lucide-react';
import { useI18n } from '@/i18n/provider';
import { cn } from '@/lib/utils';

export function LanguageSwitch({ className }: { className?: string }) {
  const { locale, toggleLocale } = useI18n();

  return (
    <button
      type="button"
      onClick={toggleLocale}
      aria-label={locale === 'bn' ? 'Switch to English' : 'বাংলায় পরিবর্তন করুন'}
      className={cn(
        'inline-flex h-9 items-center gap-1.5 rounded-xl border border-border bg-background/80 px-3 text-xs font-semibold text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        className
      )}
    >
      <Languages className="h-3.5 w-3.5 text-muted-foreground" />
      <span>{locale === 'bn' ? 'EN' : 'বাংলা'}</span>
    </button>
  );
}
