'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Loader2, FolderOpen, Plus, Search, Trash2, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { RelativeTime } from '@/components/shared/relative-time';
import { Badge } from '@/components/ui/badge';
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
  const [publishOpen, setPublishOpen] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [publishLabel, setPublishLabel] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [courseFilter, setCourseFilter] = useState('all');
  const [scopeFilter, setScopeFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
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

  const courseMap = useMemo(
    () => new Map(courses.map((c) => [c.id, c.name])),
    [courses]
  );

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
      if (scopeFilter !== 'all' && r.enrollmentScopeMode !== scopeFilter) return false;
      if (!q) return true;
      const cName = courseMap.get(r.courseId) || '';
      return (
        r.title.toLowerCase().includes(q) ||
        cName.toLowerCase().includes(q) ||
        (r.description && r.description.toLowerCase().includes(q)) ||
        r.attachments.some((a) => a.fileName.toLowerCase().includes(q))
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'oldest') {
        return new Date(a.publishedAt).getTime() - new Date(b.publishedAt).getTime();
      }
      if (sortBy === 'title') {
        return a.title.localeCompare(b.title);
      }
      return new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime();
    });
  }, [resources, query, courseFilter, scopeFilter, sortBy, courseMap]);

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
      {/* Toolbar: Search, Filters, Sort & Post Resource Button */}
      <div className="tp-surface-card flex flex-col gap-3 rounded-3xl p-4 lg:flex-row lg:items-center">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--tp-ink-muted)]" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search resources, files, or courses..."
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
            value={scopeFilter}
            onChange={setScopeFilter}
            options={[
              { value: 'all', label: 'All Scopes' },
              { value: 'dynamic_all', label: 'Dynamic' },
              { value: 'snapshot_current', label: 'Snapshot' },
            ]}
          />
          <CustomSelect
            size="sm"
            className="w-36"
            triggerClassName="h-10 rounded-full"
            value={sortBy}
            onChange={setSortBy}
            options={[
              { value: 'newest', label: 'Newest First' },
              { value: 'oldest', label: 'Oldest First' },
              { value: 'title', label: 'Title (A–Z)' },
            ]}
          />
          <Button
            onClick={() => setPublishOpen(true)}
            className="h-10 rounded-full bg-[var(--tp-cta)] px-5 font-bold text-white hover:bg-[var(--tp-cta)]/90"
          >
            <Plus className="mr-1.5 h-4 w-4" /> Post Resource
          </Button>
        </div>
      </div>

      {/* Resource List */}
      {filtered.length === 0 ? (
        <div className="tp-surface-card rounded-3xl p-12 text-center">
          <FolderOpen className="mx-auto mb-3 h-10 w-10 text-[var(--tp-ink-muted)]/60" />
          <p className="text-sm font-semibold text-[var(--tp-ink)]">No resources found</p>
          <p className="mt-1 text-xs text-[var(--tp-ink-muted)]">
            Try adjusting your search/filters or post a new resource.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((r) => (
            <div
              key={r.id}
              className="tp-surface-card flex flex-wrap items-center justify-between gap-3 rounded-3xl p-5"
            >
              <div className="min-w-0 flex-1">
                <Link
                  href={`/resources/${r.id}`}
                  className="group flex flex-wrap items-center gap-2"
                >
                  <FolderOpen className="h-4 w-4 shrink-0 text-[var(--tp-resource-accent)]" />
                  <span className="truncate font-bold text-[var(--tp-ink)] group-hover:text-[var(--tp-resource-accent)]">
                    {r.title}
                  </span>
                  {courseMap.get(r.courseId) && (
                    <Badge variant="course">{courseMap.get(r.courseId)}</Badge>
                  )}
                  <Badge
                    variant={r.enrollmentScopeMode === 'snapshot_current' ? 'warning' : 'secondary'}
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
                    <UserPlus className="mr-1.5 h-3.5 w-3.5" /> Sync Newcomers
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
