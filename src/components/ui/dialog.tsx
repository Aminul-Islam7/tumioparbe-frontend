'use client';

import * as React from 'react';
import { Dialog as BaseDialog } from '@base-ui/react/dialog';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

export function Dialog({
  open,
  onOpenChange,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: React.ReactNode;
}) {
  return (
    <BaseDialog.Root open={open} onOpenChange={onOpenChange}>
      {children}
    </BaseDialog.Root>
  );
}

export function DialogContent({
  className,
  children,
  showClose = true,
}: {
  className?: string;
  children: React.ReactNode;
  showClose?: boolean;
}) {
  return (
    <BaseDialog.Portal>
      <BaseDialog.Backdrop className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs transition-opacity duration-250 data-[starting-style]:opacity-0 data-[ending-style]:opacity-0" />
      <BaseDialog.Popup
        className={cn(
          'fixed z-50 flex w-full max-w-lg flex-col bg-[var(--tp-surface)] text-[var(--tp-ink)] shadow-2xl ring-1 ring-black/5 dark:shadow-[0_16px_56px_rgba(0,0,0,0.65)] dark:ring-white/10',
          className,
          // Mobile: bottom-docked sheet sliding up/down. Desktop (sm+): centered modal with subtle scale/fade.
          'overflow-hidden p-0 transition-all duration-300 ease-out',
          'inset-x-0 bottom-0 top-auto max-h-[90dvh] rounded-t-3xl rounded-b-none translate-x-0 translate-y-0 data-[starting-style]:translate-y-full data-[ending-style]:translate-y-full',
          'sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:max-h-[88dvh] sm:w-[94vw] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-3xl sm:data-[starting-style]:translate-y-[-48%] sm:data-[starting-style]:scale-95 sm:data-[starting-style]:opacity-0 sm:data-[ending-style]:translate-y-[-48%] sm:data-[ending-style]:scale-95 sm:data-[ending-style]:opacity-0'
        )}
      >
        {showClose && (
          <BaseDialog.Close
            aria-label="Close"
            className="absolute right-4 top-4 z-20 rounded-full p-1.5 text-[var(--tp-ink-muted)] transition-colors hover:bg-[var(--tp-surface-subtle)] hover:text-[var(--tp-ink)]"
          >
            <X className="h-4 w-4" />
            <span className="sr-only">Close</span>
          </BaseDialog.Close>
        )}
        <div className="min-h-0 flex-1 overflow-y-auto px-6 pt-6 pb-0">
          {children}
        </div>
      </BaseDialog.Popup>
    </BaseDialog.Portal>
  );
}

export function DialogHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('mb-4 space-y-1.5 pr-8', className)} {...props} />;
}

export function DialogTitle({ className, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  return (
    <BaseDialog.Title
      className={cn('text-lg font-bold leading-tight text-[var(--tp-ink)]', className)}
      {...props}
    />
  );
}

export function DialogDescription({
  className,
  ...props
}: React.HTMLAttributes<HTMLParagraphElement>) {
  return (
    <BaseDialog.Description
      className={cn('text-sm text-[var(--tp-ink-muted)]', className)}
      {...props}
    />
  );
}

export function DialogFooter({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'sticky bottom-0 z-10 -mx-6 mt-5 flex flex-col-reverse gap-2 border-t border-black/6 bg-[var(--tp-surface)] px-6 py-4 sm:flex-row sm:justify-end dark:border-white/10',
        className
      )}
      {...props}
    />
  );
}
