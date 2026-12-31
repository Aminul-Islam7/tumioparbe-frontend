import React from 'react';
import { cn } from '@/lib/utils';

export function BkashIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="62 0 58 54"
      fill="currentColor"
      aria-hidden="true"
      className={cn('h-4 w-4 shrink-0', className)}
    >
      <path d="m82.9 25.9 3.3 14.6 21.5-10.7zM89 3.8 83.2 25l24 3.8zM62.8.6l25.5 3.1-6 21.8zM62.5 4.8h3l8 10.3zM108.4 29.6l-7.5-10.3 12-2.3zM107.2 32.5l.7-2.2-18.7 9.6zM82.4 26.3 86.3 44l-11.6 9.4zM111.8 22.3h7l-5.1-5.1z" />
    </svg>
  );
}
