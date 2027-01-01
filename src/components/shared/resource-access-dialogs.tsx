'use client';

import React, { useEffect, useState } from 'react';
import { Loader2, UserPlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { InlineFeedback, type FeedbackState } from '@/components/ui/inline-feedback';
import { Switch } from '@/components/ui/switch';

export function SyncNewcomersDialog({
  resourceId,
  resourceTitle,
  open,
  onOpenChange,
  onSynced,
}: {
  resourceId: string | null;
  resourceTitle?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSynced: (count: number) => void;
}) {
  const [loadingList, setLoadingList] = useState(false);
  const [newcomers, setNewcomers] = useState<Array<{ id: string; name: string; batchName: string }>>([]);
  const [syncing, setSyncing] = useState(false);
  const [feedback, setFeedback] = useState<FeedbackState | null>(null);

  useEffect(() => {
    if (!open || !resourceId) return;
    setLoadingList(true);
    setFeedback(null);
    fetch(`/api/resources/${resourceId}/sync-newcomers`)
      .then(async (r) => {
        const d = await r.json().catch(() => ({}));
        if (!r.ok) {
          setFeedback({ type: 'error', message: d.error || 'Could not load new students.' });
          return;
        }
        setNewcomers(d.newcomers ?? []);
      })
      .catch(() => setFeedback({ type: 'error', message: 'Network error.' }))
      .finally(() => setLoadingList(false));
  }, [open, resourceId]);

  const handleConfirm = async () => {
    if (!resourceId) return;
    setSyncing(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/resources/${resourceId}/sync-newcomers`, { method: 'POST' });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ type: 'error', message: d.error || 'Could not sync students.' });
        return;
      }
      onOpenChange(false);
      onSynced(d.syncedCount ?? d.synced ?? 0);
    } catch {
      setFeedback({ type: 'error', message: 'Network error.' });
    } finally {
      setSyncing(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Sync New Students</DialogTitle>
          <DialogDescription>
            {resourceTitle
              ? `The following new students will get access to "${resourceTitle}":`
              : 'The following new students will get access to this resource:'}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 pb-2">
          {loadingList ? (
            <div className="flex items-center justify-center py-6 text-xs text-[var(--tp-ink-muted)]">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading students...
            </div>
          ) : newcomers.length === 0 ? (
            <p className="py-4 text-center text-xs text-[var(--tp-ink-muted)]">
              All enrolled students already have access to this resource.
            </p>
          ) : (
            <ul className="m-0 max-h-56 list-none space-y-1.5 overflow-y-auto p-0">
              {newcomers.map((n) => (
                <li
                  key={n.id}
                  className="flex items-center justify-between rounded-xl bg-[var(--tp-surface-subtle)] px-3.5 py-2 text-xs"
                >
                  <span className="font-semibold text-[var(--tp-ink)]">{n.name}</span>
                  <span className="text-[var(--tp-ink-muted)]">{n.batchName}</span>
                </li>
              ))}
            </ul>
          )}
          {feedback && <InlineFeedback status={feedback} />}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="rounded-full"
          >
            Cancel
          </Button>
          <Button
            type="button"
            disabled={syncing || loadingList || newcomers.length === 0}
            onClick={() => void handleConfirm()}
            className="rounded-full"
          >
            {syncing ? (
              <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
            ) : (
              <UserPlus className="mr-1.5 h-4 w-4" />
            )}
            Grant Access ({newcomers.length})
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function UpdateAccessDialog({
  resourceId,
  resourceTitle,
  currentMode,
  open,
  onOpenChange,
  onUpdated,
}: {
  resourceId: string | null;
  resourceTitle?: string;
  currentMode: 'dynamic_all' | 'snapshot_current';
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUpdated: (nextMode: 'dynamic_all' | 'snapshot_current') => void;
}) {
  const [allowFuture, setAllowFuture] = useState(currentMode === 'dynamic_all');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<FeedbackState | null>(null);

  useEffect(() => {
    if (open) {
      setAllowFuture(currentMode === 'dynamic_all');
      setFeedback(null);
    }
  }, [open, currentMode]);

  const handleSave = async () => {
    if (!resourceId) return;
    setSaving(true);
    setFeedback(null);
    const nextMode = allowFuture ? 'dynamic_all' : 'snapshot_current';
    try {
      const res = await fetch(`/api/resources/${resourceId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enrollmentScopeMode: nextMode }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ type: 'error', message: d.error || 'Could not update access.' });
        return;
      }
      onOpenChange(false);
      onUpdated(nextMode);
    } catch {
      setFeedback({ type: 'error', message: 'Network error.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Update Access</DialogTitle>
          <DialogDescription>
            {resourceTitle
              ? `Control who gets access to "${resourceTitle}".`
              : 'Control future student access for this resource.'}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 pb-2">
          <div className="flex items-center justify-between gap-4 rounded-2xl bg-[var(--tp-surface-subtle)] px-4 py-3.5">
            <div>
              <p className="text-sm font-semibold text-[var(--tp-ink)]">
                Available to future students
              </p>
              <p className="mt-0.5 text-xs text-[var(--tp-ink-muted)]">
                {allowFuture
                  ? 'Students who enroll later will automatically get access.'
                  : 'Only currently assigned/enrolled students will have access.'}
              </p>
            </div>
            <Switch checked={allowFuture} onCheckedChange={setAllowFuture} />
          </div>
          {feedback && <InlineFeedback status={feedback} />}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="rounded-full"
          >
            Cancel
          </Button>
          <Button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className="rounded-full"
          >
            {saving && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
            Save Access
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
