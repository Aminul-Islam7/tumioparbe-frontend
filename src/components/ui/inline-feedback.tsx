'use client';

import React from 'react';
import { AlertCircle, CheckCircle2, Info } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface FeedbackState {
  type: 'error' | 'success' | 'info';
  message: string;
}

interface InlineFeedbackProps {
  status: FeedbackState | null;
  className?: string;
}

export function InlineFeedback({ status, className }: InlineFeedbackProps) {
  if (!status) return null;

  const isError = status.type === 'error';
  const isSuccess = status.type === 'success';

  const Icon = isError ? AlertCircle : isSuccess ? CheckCircle2 : Info;

  return (
    <div
      role={isError ? 'alert' : 'status'}
      className={cn(
        'flex items-start gap-2 rounded-xl px-3.5 py-2.5 text-xs font-medium',
        isError
          ? 'bg-red-500/10 text-red-700 dark:text-red-300'
          : isSuccess
            ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
            : 'bg-sky-500/10 text-sky-700 dark:text-sky-300',
        className
      )}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{status.message}</span>
    </div>
  );
}
