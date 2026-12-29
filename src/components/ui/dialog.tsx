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
            <BaseDialog.Backdrop className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs transition-opacity" />
            <BaseDialog.Popup
                className={cn(
                    'fixed left-1/2 top-1/2 z-50 w-[94vw] max-w-lg max-h-[90vh] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-6 text-[hsl(var(--card-foreground))] shadow-2xl',
                    className
                )}
            >
                {showClose && (
                    <BaseDialog.Close className="absolute right-4 top-4 rounded-lg p-1.5 text-[hsl(var(--muted-foreground))] hover:bg-[hsl(var(--muted))] hover:text-[hsl(var(--foreground))]">
                        <X className="h-4 w-4" />
                        <span className="sr-only">Close</span>
                    </BaseDialog.Close>
                )}
                {children}
            </BaseDialog.Popup>
        </BaseDialog.Portal>
    );
}

export function DialogHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
    return <div className={cn('mb-4 space-y-1.5 pr-6', className)} {...props} />;
}

export function DialogTitle({ className, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
    return (
        <BaseDialog.Title
            className={cn('text-lg font-semibold leading-tight', className)}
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
            className={cn('text-sm text-[hsl(var(--muted-foreground))]', className)}
            {...props}
        />
    );
}

export function DialogFooter({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
    return (
        <div
            className={cn(
                'mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end',
                className
            )}
            {...props}
        />
    );
}
