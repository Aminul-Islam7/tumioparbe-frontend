'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Shield, Trash2, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import {
  SyncNewcomersDialog,
  UpdateAccessDialog,
} from '@/components/shared/resource-access-dialogs';
import { ResourceCard, type ResourceCardItem } from '@/components/shared/resource-card';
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

export default function TeacherResourcesPage() {
  const [batches, setBatches] = useState<TeacherBatch[]>([]);
  const [resources, setResources] = useState<ResourceCardItem[]>([]);
  const [syncTarget, setSyncTarget] = useState<ResourceCardItem | null>(null);
  const [accessTarget, setAccessTarget] = useState<ResourceCardItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ResourceCardItem | null>(null);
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

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {resources.map((r) => (
          <ResourceCard
            key={r.id}
            resource={r}
            isStaff
            onChanged={() => void load()}
            actions={
              <>
                {(r.missingNewcomerCount ?? 0) > 0 && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 rounded-full px-3 text-xs"
                    onClick={() => setSyncTarget(r)}
                  >
                    <UserPlus className="mr-1 h-3.5 w-3.5" /> Sync ({r.missingNewcomerCount})
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="outline"
                  className="h-8 rounded-full px-3 text-xs"
                  onClick={() => setAccessTarget(r)}
                >
                  <Shield className="mr-1 h-3.5 w-3.5" /> Access
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label="Delete resource"
                  className="h-8 w-8 rounded-full p-0"
                  onClick={() => {
                    setDeleteError(null);
                    setDeleteTarget(r);
                  }}
                >
                  <Trash2 className="h-4 w-4 text-red-500" />
                </Button>
              </>
            }
          />
        ))}
      </div>

      <SyncNewcomersDialog
        resourceId={syncTarget?.id ?? null}
        resourceTitle={syncTarget?.title}
        open={Boolean(syncTarget)}
        onOpenChange={(open) => !open && setSyncTarget(null)}
        onSynced={(count) => {
          toast.success(`Granted access to ${count} new student(s).`);
          void load();
        }}
      />

      <UpdateAccessDialog
        resourceId={accessTarget?.id ?? null}
        resourceTitle={accessTarget?.title}
        currentMode={
          accessTarget?.enrollmentScopeMode === 'dynamic_all' ? 'dynamic_all' : 'snapshot_current'
        }
        open={Boolean(accessTarget)}
        onOpenChange={(open) => !open && setAccessTarget(null)}
        onUpdated={() => {
          toast.success('Access updated.');
          void load();
        }}
      />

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
            Permanently delete <strong>{deleteTarget?.title}</strong> and remove all attached files
            from storage? Students will immediately lose access to it.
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
            const res = await fetch(`/api/resources/${deleteTarget.id}`, { method: 'DELETE' });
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
