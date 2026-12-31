'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { FolderOpen, Trash2, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { RelativeTime } from '@/components/shared/relative-time';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { CardSkeleton } from '@/components/ui/skeleton';
import {
  PublishResourceForm,
  type ResourceCourseOption,
} from '@/components/shared/publish-resource-form';

interface ResourceRow {
  id: string;
  courseId: string;
  title: string;
  description: string | null;
  allowDownload: boolean;
  enrollmentScopeMode: 'dynamic_all' | 'snapshot_current';
  publishedAt: string;
  attachments: Array<{ id: string; mediaType: string; fileName: string }>;
  grants: Array<{
    id: string;
    targetType: string;
    courseId: string | null;
    batchId: string | null;
    studentId: string | null;
  }>;
}

export default function AdminResourcesPage() {
  const [courses, setCourses] = useState<ResourceCourseOption[]>([]);
  const [resources, setResources] = useState<ResourceRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState<ResourceRow | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [cRes, rRes] = await Promise.all([
        fetch('/api/courses?all=true'),
        fetch('/api/resources'),
      ]);
      if (cRes.ok) {
        const cd = await cRes.json();
        setCourses(cd.courses ?? []);
      }
      if (rRes.ok) {
        const rd = await rRes.json();
        setResources(rd.resources ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const syncNewcomers = async (id: string) => {
    const res = await fetch(`/api/resources/${id}/sync-newcomers`, { method: 'POST' });
    const d = await res.json();
    if (res.ok) {
      toast.success(`Granted access to ${d.syncedCount ?? 0} newcomer(s).`);
    } else {
      toast.error(d.error || 'Could not sync newcomers.');
    }
  };

  const confirmDeleteResource = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      const res = await fetch(`/api/resources?id=${deleteTarget.id}`, { method: 'DELETE' });
      if (res.ok) {
        toast.success('Resource deleted.');
        setDeleteTarget(null);
        void load();
      } else {
        const d = await res.json().catch(() => ({}));
        setDeleteError(d.error || 'Could not delete resource.');
      }
    } finally {
      setDeleting(false);
    }
  };

  if (loading) return <CardSkeleton />;

  return (
    <div className="space-y-6">
      <PublishResourceForm courses={courses} onPublished={() => void load()} />

      <div className="space-y-3">
        {resources.map((r) => (
          <div
            key={r.id}
            className="tp-surface-card flex flex-wrap items-center justify-between gap-3 rounded-3xl p-5"
          >
            <div>
              <Link
                href={`/resources/${r.id}`}
                className="group flex flex-wrap items-center gap-2"
              >
                <FolderOpen className="h-4 w-4 text-[var(--tp-resource-accent)]" />
                <span className="font-bold text-[var(--tp-ink)] group-hover:text-[var(--tp-resource-accent)]">
                  {r.title}
                </span>
                <Badge
                  variant={r.enrollmentScopeMode === 'snapshot_current' ? 'warning' : 'course'}
                >
                  {r.enrollmentScopeMode === 'snapshot_current' ? 'Snapshot' : 'Dynamic'}
                </Badge>
                {r.allowDownload && <Badge variant="secondary">Downloadable</Badge>}
              </Link>
              <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-[var(--tp-ink-muted)]">
                <span>
                  {r.attachments.length} attachment{r.attachments.length === 1 ? '' : 's'}
                </span>
                <span>•</span>
                <RelativeTime date={r.publishedAt} />
              </p>
            </div>
            <div className="flex items-center gap-2">
              {r.enrollmentScopeMode === 'snapshot_current' && (
                <Button
                  size="sm"
                  variant="outline"
                  className="rounded-full text-xs"
                  onClick={() => void syncNewcomers(r.id)}
                >
                  <UserPlus className="mr-1.5 h-3.5 w-3.5" /> Give Access to Newcomers
                </Button>
              )}
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setDeleteError(null);
                  setDeleteTarget(r);
                }}
                aria-label="Delete resource"
              >
                <Trash2 className="h-4 w-4 text-red-500" />
              </Button>
            </div>
          </div>
        ))}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) {
            setDeleteTarget(null);
            setDeleteError(null);
          }
        }}
        title="Delete Resource"
        description={
          <>
            Permanently delete <strong>{deleteTarget?.title}</strong> and remove any attached files?
            Students will immediately lose access to it.
          </>
        }
        confirmLabel="Delete Resource"
        loading={deleting}
        error={deleteError}
        onConfirm={confirmDeleteResource}
      />
    </div>
  );
}
