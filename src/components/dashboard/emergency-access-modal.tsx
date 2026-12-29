'use client';

import React, { useState } from 'react';
import { AlertTriangle, Clock, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { useI18n } from '@/i18n/provider';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

export function EmergencyAccessModal({
  enrollmentId,
  open,
  onOpenChange,
  onActivated,
}: {
  enrollmentId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onActivated: () => void;
}) {
  const { t } = useI18n();
  const [step, setStep] = useState<1 | 2>(1);
  const [submitting, setSubmitting] = useState(false);

  const handleClose = (nextOpen: boolean) => {
    if (!nextOpen) setStep(1);
    onOpenChange(nextOpen);
  };

  const handleConfirm = async () => {
    setSubmitting(true);
    try {
      const res = await fetch(`/api/enrollments/${enrollmentId}/emergency-access`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || t.common.errorGeneric);
        return;
      }
      toast.success(t.dashboard.emergencyActiveBadge);
      handleClose(false);
      onActivated();
    } catch {
      toast.error(t.common.networkError);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent>
        {step === 1 ? (
          <>
            <DialogHeader>
              <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                <Clock className="h-5 w-5" />
              </div>
              <DialogTitle>{t.dashboard.emergencyStep1Title}</DialogTitle>
              <DialogDescription>{t.dashboard.emergencyStep1Body}</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => handleClose(false)}>
                {t.common.cancel}
              </Button>
              <Button onClick={() => setStep(2)}>{t.common.next}</Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-destructive/15 text-destructive">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <DialogTitle>{t.dashboard.emergencyStep2Title}</DialogTitle>
              <DialogDescription>{t.dashboard.emergencyStep2Body}</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => setStep(1)} disabled={submitting}>
                {t.common.back}
              </Button>
              <Button onClick={handleConfirm} disabled={submitting}>
                {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {t.dashboard.emergencyConfirmBtn}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
