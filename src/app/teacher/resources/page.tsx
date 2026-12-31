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

  const [courseId, setCourseId] = useState('');
  const [selectedBatchIds, setSelectedBatchIds] = useState<string[]>([]);
  const [targetType, setTargetType] = useState<'' | 'course' | 'batch'>('');
  const [scopeMode, setScopeMode] = useState<'dynamic_all' | 'snapshot_current'>('dynamic_all');
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [mediaType, setMediaType] = useState<'audio' | 'video' | 'pdf' | 'image' | 'external_link'>('audio');
  const [file, setFile] = useState<File | null>(null);
  const [link, setLink] = useState('');
  const [allowDownload, setAllowDownload] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [feedback, setFeedback] = useState<FeedbackState | null>(null);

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

  const uniqueCourses = Array.from(
    new Map(batches.map((b) => [b.courseId, { id: b.courseId, name: b.courseName }])).values()
  );

  const courseBatches = batches.filter((b) => b.courseId === courseId);

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!courseId || !targetType) {
      setFeedback({ type: 'error', message: 'Choose a course and who gets access.' });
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
    setUploading(true);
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
      } else if (link.trim()) {
        attachments.push({
          mediaType,
          fileName: title.trim(),
          externalUrl: link.trim(),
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
      if (res.ok) {
        setFeedback({ type: 'success', message: 'Resource published.' });
        setTitle('');
        setDesc('');
        setFile(null);
        setLink('');
        setTargetType('');
        setSelectedBatchIds([]);
        void load();
      } else {
        const d = await res.json().catch(() => ({}));
        setFeedback({ type: 'error', message: d.error || 'Could not publish resource.' });
      }
    } finally {
      setUploading(false);
    }
  };

  if (loading) return <CardSkeleton />;

  return (
    <div className="space-y-6">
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
                options={uniqueCourses.map((c) => ({ value: c.id, label: c.name }))}
              />
            </div>
            <div className="space-y-1">
              <Label>Title *</Label>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} required />
            </div>
          </div>

          <Textarea value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Description / practice notes..." />

          <div className="rounded-2xl bg-[var(--tp-surface-subtle)] p-4 space-y-3">
            <Label className="text-xs font-bold uppercase tracking-wide text-[var(--tp-ink-muted)]">
              Access Scope * (No default choice)
            </Label>
            <div className="flex gap-2">
              <Button type="button" size="sm" variant={targetType === 'course' ? 'default' : 'outline'} className="rounded-full" onClick={() => setTargetType('course')}>
                Whole Course
              </Button>
              <Button type="button" size="sm" variant={targetType === 'batch' ? 'default' : 'outline'} className="rounded-full" onClick={() => setTargetType('batch')}>
                Specific Batch(es)
              </Button>
            </div>
            {targetType === 'batch' && (
              <div className="flex flex-wrap gap-2">
                {courseBatches.map((b) => {
                  const active = selectedBatchIds.includes(b.id);
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() =>
                        setSelectedBatchIds((prev) =>
                          active ? prev.filter((x) => x !== b.id) : [...prev, b.id]
                        )
                      }
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${
                        active ? 'bg-sky-500 text-white' : 'bg-[var(--tp-surface)]'
                      }`}
                    >
                      {b.name}
                    </button>
                  );
                })}
              </div>
            )}
            {targetType && (
              <div className="flex flex-wrap gap-4 text-xs">
                <label className="flex items-center gap-2">
                  <input type="radio" checked={scopeMode === 'dynamic_all'} onChange={() => setScopeMode('dynamic_all')} />
                  All joiners (past &amp; future)
                </label>
                <label className="flex items-center gap-2">
                  <input type="radio" checked={scopeMode === 'snapshot_current'} onChange={() => setScopeMode('snapshot_current')} />
                  Only currently enrolled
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
            <Input value={link} onChange={(e) => setLink(e.target.value)} placeholder="Or YouTube / Drive URL" />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="flex items-center gap-2 text-xs font-semibold">
              <Switch checked={allowDownload} onCheckedChange={setAllowDownload} /> Allow Download
            </label>
            <Button type="submit" disabled={uploading} className="rounded-full bg-sky-500 text-white shadow-md shadow-sky-500/25 hover:bg-sky-600 font-bold">
              {uploading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Publish Resource
            </Button>
          </div>
        </form>
      </div>

      <div className="space-y-3">
        {resources.map((r) => (
          <div key={r.id} className="tp-surface-card rounded-3xl p-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <FolderOpen className="h-4 w-4 text-[var(--tp-resource-accent)]" />
                <span className="font-bold text-[var(--tp-ink)]">{r.title}</span>
                <Badge variant={r.enrollmentScopeMode === 'snapshot_current' ? 'warning' : 'course'}>
                  {r.enrollmentScopeMode === 'snapshot_current' ? 'Snapshot' : 'Dynamic'}
                </Badge>
              </div>
              <p className="text-xs text-[var(--tp-ink-muted)]">
                {new Date(r.publishedAt).toLocaleString()} • {r.attachments.length} attachment(s)
              </p>
            </div>
            <div className="flex items-center gap-2">
              {r.enrollmentScopeMode === 'snapshot_current' && (
                <Button
                  size="sm"
                  variant="outline"
                  className="rounded-full text-xs"
                  onClick={async () => {
                    const res = await fetch(`/api/resources/${r.id}/sync-newcomers`, { method: 'POST' });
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
