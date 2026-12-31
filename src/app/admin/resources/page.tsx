'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { FolderOpen, Loader2, Trash2, Upload, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input, Label, Textarea } from '@/components/ui/input';
import { CustomSelect } from '@/components/ui/custom-select';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { InlineFeedback, type FeedbackState } from '@/components/ui/inline-feedback';
import { Switch } from '@/components/ui/switch';
import { CardSkeleton } from '@/components/ui/skeleton';

interface CourseOpt {
  id: string;
  name: string;
  batches: Array<{ id: string; name: string }>;
}

interface ResourceRow {
  id: string;
  courseId: string;
  title: string;
  description: string | null;
  allowDownload: boolean;
  enrollmentScopeMode: 'dynamic_all' | 'snapshot_current';
  publishedAt: string;
  attachments: Array<{ id: string; mediaType: string; fileName: string }>;
  grants: Array<{ id: string; targetType: string; courseId: string | null; batchId: string | null; studentId: string | null }>;
}

export default function AdminResourcesPage() {
  const [courses, setCourses] = useState<CourseOpt[]>([]);
  const [resources, setResources] = useState<ResourceRow[]>([]);
  const [loading, setLoading] = useState(true);

  const [courseId, setCourseId] = useState('');
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [targetType, setTargetType] = useState<'' | 'course' | 'batch'>('');
  const [selectedBatchIds, setSelectedBatchIds] = useState<string[]>([]);
  const [scopeMode, setScopeMode] = useState<'dynamic_all' | 'snapshot_current'>('dynamic_all');
  const [allowDownload, setAllowDownload] = useState(false);
  const [mediaType, setMediaType] = useState<'audio' | 'video' | 'pdf' | 'image' | 'external_link'>('audio');
  const [file, setFile] = useState<File | null>(null);
  const [externalUrl, setExternalUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<FeedbackState | null>(null);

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

  const selectedCourse = courses.find((c) => c.id === courseId);

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!courseId || !targetType) {
      setFeedback({ type: 'error', message: 'Please select a course AND who gets access (no default choice).' });
      return;
    }
    if (targetType === 'batch' && selectedBatchIds.length === 0) {
      setFeedback({ type: 'error', message: 'Select at least one batch.' });
      return;
    }
    if (!title.trim()) {
      setFeedback({ type: 'error', message: 'Title is required.' });
      return;
    }
    setSubmitting(true);
    try {
      const attachments: Array<Record<string, unknown>> = [];
      if (file) {
        const pre = await fetch('/api/resources/presign', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fileName: file.name,
            contentType: file.type || 'application/octet-stream',
            folder: 'resources',
          }),
        });
        const preData = await pre.json();
        if (!pre.ok) {
          setFeedback({ type: 'error', message: preData.error || 'Could not prepare upload.' });
          return;
        }
        const put = await fetch(preData.uploadUrl, {
          method: 'PUT',
          headers: { 'Content-Type': file.type || 'application/octet-stream' },
          body: file,
        });
        if (!put.ok) {
          setFeedback({ type: 'error', message: 'File upload failed.' });
          return;
        }
        attachments.push({
          mediaType,
          fileName: file.name,
          mimeType: file.type,
          fileSizeBytes: file.size,
          r2Key: preData.key,
        });
      } else if (externalUrl.trim()) {
        attachments.push({
          mediaType,
          fileName: title.trim(),
          externalUrl: externalUrl.trim(),
        });
      }

      const res = await fetch('/api/resources', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          courseId,
          title: title.trim(),
          description: desc.trim(),
          allowDownload,
          enrollmentScopeMode: scopeMode,
          targetType,
          batchIds: targetType === 'batch' ? selectedBatchIds : undefined,
          attachments,
        }),
      });
      if (!res.ok) {
        const d = await res.json();
        setFeedback({ type: 'error', message: d.error || 'Could not publish resource.' });
        return;
      }
      setFeedback({ type: 'success', message: 'Resource published.' });
      setTitle('');
      setDesc('');
      setTargetType('');
      setSelectedBatchIds([]);
      setFile(null);
      setExternalUrl('');
      void load();
    } finally {
      setSubmitting(false);
    }
  };

  const syncNewcomers = async (id: string) => {
    const res = await fetch(`/api/resources/${id}/sync-newcomers`, { method: 'POST' });
    const d = await res.json();
    if (res.ok) {
      toast.success(`Granted access to ${d.syncedCount ?? 0} newcomer(s).`);
    } else {
      toast.error(d.error || 'Could not sync newcomers.');
    }
  };

  const [deleteTarget, setDeleteTarget] = useState<ResourceRow | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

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
      {/* Publish Resource Card */}
      <div className="tp-surface-card rounded-3xl p-6 space-y-4">
        <h2 className="flex items-center gap-2 text-lg font-extrabold text-[var(--tp-ink)]">
          <Upload className="h-5 w-5 text-[var(--tp-resource-accent)]" /> Publish Resource
        </h2>
        <form noValidate onSubmit={handlePublish} className="space-y-4">
          <InlineFeedback status={feedback} />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label>Course *</Label>
              <CustomSelect
                value={courseId}
                onChange={(val) => {
                  setCourseId(val);
                  setSelectedBatchIds([]);
                }}
                placeholder="Select course..."
                triggerClassName="h-10"
                options={courses.map((c) => ({ value: c.id, label: c.name }))}
              />
            </div>
            <div className="space-y-1">
              <Label>Title *</Label>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Week 4 Poem Audio" required />
            </div>
          </div>

          <Textarea value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Notes / lyrics instructions (optional)" />

          {/* Mandatory Target Choice (NO default per plan) */}
          <div className="rounded-2xl bg-[var(--tp-surface-subtle)] p-4 space-y-3">
            <Label className="text-xs font-bold uppercase tracking-wide text-[var(--tp-ink-muted)]">
              Who Gets Access? * (No default choice)
            </Label>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant={targetType === 'course' ? 'default' : 'outline'}
                className="rounded-full"
                onClick={() => setTargetType('course')}
              >
                Whole Course
              </Button>
              <Button
                type="button"
                size="sm"
                variant={targetType === 'batch' ? 'default' : 'outline'}
                className="rounded-full"
                onClick={() => setTargetType('batch')}
              >
                Specific Batch(es)
              </Button>
            </div>

            {targetType === 'batch' && selectedCourse && (
              <div className="flex flex-wrap gap-2">
                {selectedCourse.batches.map((b) => {
                  const checked = selectedBatchIds.includes(b.id);
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() =>
                        setSelectedBatchIds((prev) =>
                          checked ? prev.filter((x) => x !== b.id) : [...prev, b.id]
                        )
                      }
                      className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                        checked
                          ? 'bg-[var(--tp-course-accent)] text-white'
                          : 'bg-[var(--tp-surface)] text-[var(--tp-ink-muted)]'
                      }`}
                    >
                      {b.name}
                    </button>
                  );
                })}
              </div>
            )}

            {targetType && (
              <div className="flex flex-wrap gap-3 pt-1 text-xs">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="scopeMode"
                    checked={scopeMode === 'dynamic_all'}
                    onChange={() => setScopeMode('dynamic_all')}
                  />
                  <span><strong>Dynamic:</strong> Everyone regardless of join date</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="scopeMode"
                    checked={scopeMode === 'snapshot_current'}
                    onChange={() => setScopeMode('snapshot_current')}
                  />
                  <span><strong>Snapshot:</strong> Only currently enrolled students</span>
                </label>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <CustomSelect
              value={mediaType}
              onChange={(val) => setMediaType(val as typeof mediaType)}
              triggerClassName="h-10"
              options={[
                { value: 'audio', label: 'Audio' },
                { value: 'video', label: 'Video' },
                { value: 'pdf', label: 'PDF' },
                { value: 'image', label: 'Image' },
                { value: 'external_link', label: 'External Link' },
              ]}
            />
            <Input type="file" onChange={(e) => setFile(e.target.files?.[0] || null)} />
            <Input value={externalUrl} onChange={(e) => setExternalUrl(e.target.value)} placeholder="Or YouTube / Drive URL" />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-xs font-semibold">
              <Switch checked={allowDownload} onCheckedChange={setAllowDownload} />
              Allow Download
            </label>
            <Button type="submit" disabled={submitting} className="rounded-full font-bold px-7">
              {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Publish Resource
            </Button>
          </div>
        </form>
      </div>

      {/* Resource List */}
      <div className="space-y-3">
        {resources.map((r) => (
          <div
            key={r.id}
            className="tp-surface-card rounded-3xl p-5 flex flex-wrap items-center justify-between gap-4"
          >
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <FolderOpen className="h-4 w-4 text-[var(--tp-resource-accent)]" />
                <p className="font-bold text-[var(--tp-ink)]">{r.title}</p>
                <Badge variant={r.enrollmentScopeMode === 'snapshot_current' ? 'warning' : 'course'}>
                  {r.enrollmentScopeMode === 'snapshot_current' ? 'Snapshot' : 'Dynamic'}
                </Badge>
                {r.allowDownload && <Badge variant="secondary">Downloadable</Badge>}
              </div>
              <p className="text-xs text-[var(--tp-ink-muted)]">
                Published {new Date(r.publishedAt).toLocaleString()} • {r.attachments.length} attachment(s)
              </p>
            </div>

            <div className="flex items-center gap-2">
              {r.enrollmentScopeMode === 'snapshot_current' && (
                <Button
                  size="sm"
                  variant="outline"
                  className="rounded-full text-xs"
                  onClick={() => syncNewcomers(r.id)}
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
