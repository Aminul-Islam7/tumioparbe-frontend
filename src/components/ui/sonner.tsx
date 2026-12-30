'use client';

import { useEffect, useState } from 'react';
import { Toaster as SonnerToaster } from 'sonner';
import { useTheme } from 'next-themes';

export function Toaster() {
  const { resolvedTheme } = useTheme();
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  return (
    <SonnerToaster
      theme={resolvedTheme === 'dark' ? 'dark' : 'light'}
      position={isMobile ? 'top-center' : 'bottom-right'}
      closeButton
      duration={3500}
      toastOptions={{
        unstyled: false,
        classNames: {
          toast:
            'rounded-2xl font-sans backdrop-blur-xl bg-[var(--tp-surface)]/92 text-[var(--tp-ink)] border border-slate-900/8 dark:border-white/10 shadow-[0_12px_36px_-10px_rgba(15,23,42,0.18)] px-4 py-3 pr-9 text-sm',
          title: 'font-semibold text-[var(--tp-ink)]',
          description: 'text-xs text-[var(--tp-ink-muted)]',
          closeButton:
            '!left-auto !right-2 !top-2 !transform-none bg-[var(--tp-surface)] text-[var(--tp-ink-muted)] border border-slate-900/10 dark:border-white/10 hover:text-[var(--tp-ink)]',
          actionButton:
            'rounded-full bg-[var(--tp-ink)] text-[var(--tp-surface)] text-xs font-semibold px-3 py-1',
          cancelButton:
            'rounded-full bg-[var(--tp-surface-subtle)] text-[var(--tp-ink-muted)] text-xs font-semibold px-3 py-1',
        },
      }}
    />
  );
}
