'use client';

import React from 'react';
import { AlertTriangle, Loader2, ShieldAlert } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { InlineFeedback } from '@/components/ui/inline-feedback';

interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'destructive' | 'warning' | 'default';
  loading?: boolean;
  blocked?: boolean;
  error?: string | null;
  onConfirm: () => void | Promise<void>;
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = 'Confirm Delete',
  cancelLabel = 'Cancel',
  variant = 'destructive',
  loading = false,
  blocked = false,
  error = null,
  onConfirm,
}: ConfirmDialogProps) {
  const isDestructive = variant === 'destructive';
  const Icon = blocked || variant === 'warning' ? ShieldAlert : AlertTriangle;

  return (
    <Dialog open={open} onOpenChange={(next) => !loading && onOpenChange(next)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-start gap-3">
            <div
              className={
                blocked || variant === 'warning'
                  ? 'flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                  : 'flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-red-100 text-red-600 dark:bg-red-950/60 dark:text-red-400'
              }
            >
              <Icon className="h-5 w-5" />
            </div>
            <div className="min-w-0 pt-0.5">
              <DialogTitle>{title}</DialogTitle>
              <DialogDescription className="mt-1.5 leading-relaxed">
                {description}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {error && (
          <div className="mb-2">
            <InlineFeedback status={{ type: 'error', message: error }} />
          </div>
        )}

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={loading}
            onClick={() => onOpenChange(false)}
          >
            {blocked ? 'Close' : cancelLabel}
          </Button>
          {!blocked && (
            <Button
              type="button"
              variant={isDestructive ? 'destructive' : 'default'}
              disabled={loading}
              onClick={() => void onConfirm()}
            >
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {confirmLabel}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
