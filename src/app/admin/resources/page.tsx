'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FolderOpen, Loader2, Plus, Search, Shield, Trash2, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import {
  SyncNewcomersDialog,
  UpdateAccessDialog,
} from '@/components/shared/resource-access-dialogs';
import { ResourceCard, type ResourceCardItem } from '@/components/shared/resource-card';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { CustomSelect } from '@/components/ui/custom-select';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { CardSkeleton } from '@/components/ui/skeleton';
import {
  PublishResourceForm,
  type ResourceCourseOption,
} from '@/components/shared/publish-resource-form';

export default function AdminResourcesPage() {
  const [courses, setCourses] = useState<ResourceCourseOption[]>([]);
  const [resources, setResources] = useState<ResourceCardItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [publishOpen, setPublishOpen] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [publishLabel, setPublishLabel] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [courseFilter, setCourseFilter] = useState('all');
  const [sortBy, setSortBy] = useState('oldest');
  const [syncTarget, setSyncTarget] = useState<ResourceCardItem | null>(null);
  const [accessTarget, setAccessTarget] = useState<ResourceCardItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ResourceCardItem | null>(null);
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

  const courseOptions = useMemo(
    () => [
      { value: 'all', label: 'All Courses' },
      ...courses.map((c) => ({ value: c.id, label: c.name })),
    ],
    [courses]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = resources.filter((r) => {
      if (courseFilter !== 'all' && r.courseId !== courseFilter) return false;
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        (r.courseName && r.courseName.toLowerCase().includes(q)) ||
        (r.authorName && r.authorName.toLowerCase().includes(q)) ||
        (r.batchNames && r.batchNames.some((b) => b.toLowerCase().includes(q))) ||
        (r.description && r.description.toLowerCase().includes(q))
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'newest') {
        return new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime();
      }
      if (sortBy === 'title') {
        return a.title.localeCompare(b.title);
      }
      return new Date(a.publishedAt).getTime() - new Date(b.publishedAt).getTime();
    });
  }, [resources, query, courseFilter, sortBy]);

  const confirmDeleteResource = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      const res = await fetch(`/api/resources/${deleteTarget.id}`, { method: 'DELETE' });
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
    <div className="space-y-5">
      {/* Toolbar: Search, Course Filter, Sort & Post Resource Button */}
      <div className="tp-surface-card flex flex-col gap-3 rounded-3xl p-4 lg:flex-row lg:items-center">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--tp-ink-muted)]" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search resources, author, course, or batch..."
            className="h-10 rounded-full border-transparent bg-[var(--tp-surface-subtle)] pl-10"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <CustomSelect
            size="sm"
            className="w-44"
            triggerClassName="h-10 rounded-full"
            value={courseFilter}
            onChange={setCourseFilter}
            options={courseOptions}
          />
          <CustomSelect
            size="sm"
            className="w-36"
            triggerClassName="h-10 rounded-full"
            value={sortBy}
            onChange={setSortBy}
            options={[
              { value: 'oldest', label: 'Oldest First' },
              { value: 'newest', label: 'Newest First' },
              { value: 'title', label: 'Title (A–Z)' },
            ]}
          />
          <Button
            onClick={() => setPublishOpen(true)}
            className="h-10 rounded-full bg-[var(--tp-cta)] px-5 font-bold text-white hover:bg-[var(--tp-cta-hover)]"
          >
            <Plus className="mr-1.5 h-4 w-4" /> Post Resource
          </Button>
        </div>
      </div>

      {/* Resource Cards */}
      {filtered.length === 0 ? (
        <div className="tp-surface-card rounded-3xl p-12 text-center">
          <FolderOpen className="mx-auto mb-3 h-10 w-10 text-[var(--tp-ink-muted)]/60" />
          <p className="text-sm font-semibold text-[var(--tp-ink)]">No resources found</p>
          <p className="mt-1 text-xs text-[var(--tp-ink-muted)]">
            Try adjusting your search/filters or post a new resource.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {filtered.map((r) => (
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
                    className="h-8 w-8 rounded-full p-0"
                    onClick={() => {
                      setDeleteError(null);
                      setDeleteTarget(r);
                    }}
                    aria-label="Delete resource"
                  >
                    <Trash2 className="h-4 w-4 text-red-500" />
                  </Button>
                </>
              }
            />
          ))}
        </div>
      )}

      {/* Post Resource Modal */}
      <Dialog open={publishOpen} onOpenChange={setPublishOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>Post Resource</DialogTitle>
          </DialogHeader>
          <div className="pb-4">
            <PublishResourceForm
              courses={courses}
              formId="admin-post-resource-form"
              hideHeader
              hideSubmit
              onUploadingChange={(busy, label) => {
                setPublishing(busy);
                setPublishLabel(label);
              }}
              onPublished={() => {
                setPublishOpen(false);
                void load();
              }}
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setPublishOpen(false)}
              className="rounded-full"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="admin-post-resource-form"
              disabled={publishing}
              className="rounded-full bg-sky-500 px-6 font-bold text-white shadow-md shadow-sky-500/25 hover:bg-sky-600"
            >
              {publishing && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {publishLabel || 'Publish Resource'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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
        onConfirm={confirmDeleteResource}
      />
    </div>
  );
}
