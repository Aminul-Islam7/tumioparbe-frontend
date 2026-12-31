'use client';

import * as React from 'react';
import { Dialog as BaseDialog } from '@base-ui/react/dialog';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

const DialogContext = React.createContext<{
  onOpenChange: (open: boolean) => void;
} | null>(null);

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
    <DialogContext.Provider value={{ onOpenChange }}>
      <BaseDialog.Root open={open} onOpenChange={onOpenChange}>
        {children}
      </BaseDialog.Root>
    </DialogContext.Provider>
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
  const ctx = React.useContext(DialogContext);
  const [dragY, setDragY] = React.useState(0);
  const [dragging, setDragging] = React.useState(false);
  const touchStartYRef = React.useRef<number | null>(null);
  const touchStartTimeRef = React.useRef<number>(0);

  const isMobileViewport = () =>
    typeof window !== 'undefined' && window.innerWidth < 640;

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!isMobileViewport()) return;
    touchStartYRef.current = e.touches[0].clientY;
    touchStartTimeRef.current = Date.now();
    setDragging(true);
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (touchStartYRef.current === null || !isMobileViewport()) return;
    const delta = e.touches[0].clientY - touchStartYRef.current;
    if (delta > 0) {
      setDragY(delta);
    } else {
      setDragY(0);
    }
  };

  const handleTouchEnd = () => {
    if (touchStartYRef.current === null) return;
    const elapsed = Math.max(1, Date.now() - touchStartTimeRef.current);
    const velocity = dragY / elapsed; // px/ms
    const shouldClose = dragY > 90 || (dragY > 40 && velocity > 0.45);
    touchStartYRef.current = null;
    setDragging(false);
    if (shouldClose && ctx) {
      setDragY(0);
      ctx.onOpenChange(false);
    } else {
      setDragY(0);
    }
  };

  return (
    <BaseDialog.Portal>
      <BaseDialog.Backdrop className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs transition-opacity duration-300 data-[starting-style]:opacity-0 data-[ending-style]:opacity-0" />
      <BaseDialog.Popup
        style={
          dragY > 0
            ? {
                transform: `translateY(${dragY}px)`,
                transition: dragging ? 'none' : 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)',
              }
            : undefined
        }
        className={cn(
          'fixed z-50 flex w-full max-w-lg flex-col bg-[var(--tp-surface)] text-[var(--tp-ink)] shadow-2xl ring-1 ring-black/5 dark:shadow-[0_16px_56px_rgba(0,0,0,0.65)] dark:ring-white/10',
          className,
          // Mobile: bottom sheet with slide-in / slide-out from bottom edge
          'overflow-hidden p-0 transition-[transform,opacity] duration-300 ease-out will-change-transform',
          'inset-x-0 bottom-0 top-auto max-h-[92dvh] rounded-t-3xl rounded-b-none translate-x-0 translate-y-0 data-[starting-style]:translate-y-full data-[ending-style]:translate-y-full',
          // Desktop (sm+): centered modal with subtle scale/fade
          'sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:max-h-[88dvh] sm:w-[94vw] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-3xl sm:data-[starting-style]:-translate-y-[48%] sm:data-[starting-style]:scale-95 sm:data-[starting-style]:opacity-0 sm:data-[ending-style]:-translate-y-[48%] sm:data-[ending-style]:scale-95 sm:data-[ending-style]:opacity-0'
        )}
      >
        {/* Mobile swipe-to-dismiss handle */}
        <div
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onTouchCancel={handleTouchEnd}
          className="flex shrink-0 cursor-grab touch-none items-center justify-center bg-[var(--tp-surface)] pt-2.5 pb-1 active:cursor-grabbing sm:hidden"
        >
          <span className="h-1.5 w-11 rounded-full bg-slate-300 dark:bg-slate-600" />
        </div>

        {showClose && (
          <BaseDialog.Close
            aria-label="Close"
            className="absolute right-4 top-4 z-30 rounded-full p-1.5 text-[var(--tp-ink-muted)] transition-colors hover:bg-[var(--tp-surface-subtle)] hover:text-[var(--tp-ink)] sm:top-4"
          >
            <X className="h-4 w-4" />
            <span className="sr-only">Close</span>
          </BaseDialog.Close>
        )}

        <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-0">
          {children}
        </div>
      </BaseDialog.Popup>
    </BaseDialog.Portal>
  );
}

export function DialogHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'sticky top-0 z-20 -mx-6 mb-4 space-y-1.5 border-b border-black/6 bg-[var(--tp-surface)] px-6 pt-3 pb-3.5 pr-12 sm:pt-5 dark:border-white/10',
        className
      )}
      {...props}
    />
  );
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
        'sticky bottom-0 z-20 -mx-6 mt-5 flex flex-col-reverse gap-2 border-t border-black/6 bg-[var(--tp-surface)] px-6 py-4 sm:flex-row sm:justify-end dark:border-white/10',
        className
      )}
      {...props}
    />
  );
}
