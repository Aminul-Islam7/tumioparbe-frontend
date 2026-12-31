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

interface TeacherBatch {
  id: string;
  courseId: string;
  name: string;
  courseName: string;
}

interface ResourceRow {
  id: string;
  title: string;
  enrollmentScopeMode: string;
  allowDownload: boolean;
  publishedAt: string;
  attachments: Array<{ id: string }>;
}

export default function TeacherResourcesPage() {
  const [batches, setBatches] = useState<TeacherBatch[]>([]);
  const [resources, setResources] = useState<ResourceRow[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<ResourceRow | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const [bRes, rRes] = await Promise.all([
        fetch('/api/teacher/batches'),
        fetch('/api/resources'),
      ]);
      if (bRes.ok) {
        const bd = await bRes.json();
        setBatches(bd.batches ?? []);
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

  const courses: ResourceCourseOption[] = Array.from(
    batches.reduce((map, b) => {
      const existing = map.get(b.courseId);
      if (existing) {
        existing.batches.push({ id: b.id, name: b.name });
      } else {
        map.set(b.courseId, {
          id: b.courseId,
          name: b.courseName,
          batches: [{ id: b.id, name: b.name }],
        });
      }
      return map;
    }, new Map<string, ResourceCourseOption>())
  ).map(([, c]) => c);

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
                  onClick={async () => {
                    const res = await fetch(`/api/resources/${r.id}/sync-newcomers`, {
                      method: 'POST',
                    });
                    const d = await res.json();
                    toast.success(`Synced ${d.syncedCount ?? 0} newcomer(s).`);
                  }}
                >
                  <UserPlus className="mr-1 h-3.5 w-3.5" /> Sync Newcomers
                </Button>
              )}
              <Button
                size="sm"
                variant="ghost"
                aria-label="Delete resource"
                onClick={() => {
                  setDeleteError(null);
                  setDeleteTarget(r);
                }}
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
        onConfirm={async () => {
          if (!deleteTarget) return;
          setDeleting(true);
          setDeleteError(null);
          try {
            const res = await fetch(`/api/resources?id=${deleteTarget.id}`, { method: 'DELETE' });
            if (!res.ok) {
              const d = await res.json().catch(() => ({}));
              setDeleteError(d.error || 'Could not delete resource.');
              return;
            }
            toast.success('Resource deleted.');
            setDeleteTarget(null);
            void load();
          } finally {
            setDeleting(false);
          }
        }}
      />
    </div>
  );
}
