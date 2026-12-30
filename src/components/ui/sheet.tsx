'use client';

import * as React from 'react';
import { Dialog as BaseDialog } from '@base-ui/react/dialog';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

export function Sheet({
  open,
  onOpenChange,
  children,
}: {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  children: React.ReactNode;
}) {
  return (
    <BaseDialog.Root open={open} onOpenChange={onOpenChange}>
      {children}
    </BaseDialog.Root>
  );
}

export const SheetTrigger = BaseDialog.Trigger;
export const SheetClose = BaseDialog.Close;

type SheetSide = 'right' | 'left' | 'top' | 'bottom';

const SIDE_CLASSES: Record<SheetSide, string> = {
  right:
    'inset-y-0 right-0 h-full w-72 max-w-[85vw] border-l border-slate-900/8 dark:border-white/10 data-[starting-style]:translate-x-full data-[ending-style]:translate-x-full',
  left:
    'inset-y-0 left-0 h-full w-72 max-w-[85vw] border-r border-slate-900/8 dark:border-white/10 data-[starting-style]:-translate-x-full data-[ending-style]:-translate-x-full',
  top:
    'inset-x-0 top-0 w-full border-b border-slate-900/8 dark:border-white/10 data-[starting-style]:-translate-y-full data-[ending-style]:-translate-y-full',
  bottom:
    'inset-x-0 bottom-0 w-full border-t border-slate-900/8 dark:border-white/10 data-[starting-style]:translate-y-full data-[ending-style]:translate-y-full',
};

export function SheetContent({
  side = 'right',
  className,
  children,
  showClose = true,
}: {
  side?: SheetSide;
  className?: string;
  children: React.ReactNode;
  showClose?: boolean;
}) {
  return (
    <BaseDialog.Portal>
      <BaseDialog.Backdrop className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-sm transition-opacity duration-200 data-[starting-style]:opacity-0 data-[ending-style]:opacity-0" />
      <BaseDialog.Popup
        className={cn(
          'fixed z-50 flex flex-col bg-[var(--tp-surface)] p-5 text-[var(--tp-ink)] shadow-2xl transition-transform duration-250 ease-out outline-none',
          SIDE_CLASSES[side],
          className
        )}
      >
        {showClose && (
          <BaseDialog.Close
            className="absolute right-4 top-4 inline-flex h-8 w-8 items-center justify-center rounded-full bg-[var(--tp-surface-subtle)] text-[var(--tp-ink-muted)] transition-colors hover:text-[var(--tp-ink)]"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </BaseDialog.Close>
        )}
        {children}
      </BaseDialog.Popup>
    </BaseDialog.Portal>
  );
}

export function SheetHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('mb-4 flex flex-col gap-1 pr-10', className)} {...props} />;
}

export function SheetTitle({ className, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  return <BaseDialog.Title className={cn('text-base font-bold', className)} {...props} />;
}

export function SheetDescription({
  className,
  ...props
}: React.HTMLAttributes<HTMLParagraphElement>) {
  return (
    <BaseDialog.Description
      className={cn('text-xs text-[var(--tp-ink-muted)]', className)}
      {...props}
    />
  );
}

export function SheetFooter({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('mt-auto flex flex-col gap-2 pt-4', className)} {...props} />;
}
