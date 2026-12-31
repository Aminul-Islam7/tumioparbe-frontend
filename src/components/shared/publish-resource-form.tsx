'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  File as FileIcon,
  FileAudio,
  FileImage,
  FileText,
  FileVideo,
  Link2,
  Loader2,
  Upload,
  X,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { CustomSelect } from '@/components/ui/custom-select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { InlineFeedback, type FeedbackState } from '@/components/ui/inline-feedback';
import { Input, Label, Textarea } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';

export interface ResourceCourseOption {
  id: string;
  name: string;
  batches: Array<{ id: string; name: string }>;
}

export type DetectedMediaType = 'audio' | 'video' | 'image' | 'pdf' | 'file';

interface SelectedFileItem {
  id: string;
  file: File;
  mediaType: DetectedMediaType;
  previewUrl: string | null;
  allowDownload: boolean;
}

function detectMediaType(file: File): DetectedMediaType {
  const mime = (file.type || '').toLowerCase();
  const ext = file.name.split('.').pop()?.toLowerCase() || '';

  if (
    mime.startsWith('image/') ||
    ['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg', 'bmp'].includes(ext)
  ) {
    return 'image';
  }
  if (
    mime.startsWith('audio/') ||
    ['mp3', 'wav', 'm4a', 'ogg', 'aac', 'flac', 'opus'].includes(ext)
  ) {
    return 'audio';
  }
  if (
    mime.startsWith('video/') ||
    ['mp4', 'webm', 'mov', 'mkv', 'avi', 'm4v'].includes(ext)
  ) {
    return 'video';
  }
  if (mime === 'application/pdf' || ext === 'pdf') {
    return 'pdf';
  }
  return 'file';
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const TYPE_META: Record<
  DetectedMediaType,
  {
    label: string;
    badgeVariant: 'course' | 'live' | 'resource' | 'warning' | 'secondary';
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  audio: { label: 'Audio', badgeVariant: 'resource', Icon: FileAudio },
  video: { label: 'Video', badgeVariant: 'course', Icon: FileVideo },
  image: { label: 'Image', badgeVariant: 'live', Icon: FileImage },
  pdf: { label: 'PDF', badgeVariant: 'warning', Icon: FileText },
  file: { label: 'File', badgeVariant: 'secondary', Icon: FileIcon },
};

export function PublishResourceForm({
  courses,
  onPublished,
}: {
  courses: ResourceCourseOption[];
  onPublished: () => void;
}) {
  const [courseId, setCourseId] = useState('');
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [targetType, setTargetType] = useState<'course' | 'batch'>('batch');
  const [selectedBatchIds, setSelectedBatchIds] = useState<string[]>([]);
  const [scopeMode, setScopeMode] = useState<'dynamic_all' | 'snapshot_current'>('dynamic_all');
  const [files, setFiles] = useState<SelectedFileItem[]>([]);
  const [previewTarget, setPreviewTarget] = useState<SelectedFileItem | null>(null);
  const [externalUrl, setExternalUrl] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  const [maxUploadMb, setMaxUploadMb] = useState<number>(5);
  const [feedback, setFeedback] = useState<FeedbackState | null>(null);

  useEffect(() => {
    fetch('/api/admin/settings')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const val = Number(d?.settings?.maxResourceUploadSizeMb);
        if (Number.isFinite(val) && val > 0) setMaxUploadMb(val);
      })
      .catch(() => {});
  }, []);

  const inputRef = useRef<HTMLInputElement>(null);
  const filesRef = useRef<SelectedFileItem[]>([]);
  filesRef.current = files;

  useEffect(() => {
    return () => {
      for (const item of filesRef.current) {
        if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
      }
    };
  }, []);

  const selectedCourse = courses.find((c) => c.id === courseId);
  const courseBatches = selectedCourse?.batches ?? [];

  const addFiles = (incoming: FileList | File[]) => {
    const arr = Array.from(incoming);
    if (arr.length === 0) return;

    const maxBytes = maxUploadMb * 1024 * 1024;
    const rejected: string[] = [];
    const accepted: File[] = [];
    for (const f of arr) {
      if (f.size > maxBytes) {
        rejected.push(`${f.name} (${formatBytes(f.size)})`);
      } else {
        accepted.push(f);
      }
    }

    if (accepted.length > 0) {
      const added: SelectedFileItem[] = accepted.map((file) => {
        const mediaType = detectMediaType(file);
        const previewUrl =
          mediaType === 'image' ||
          mediaType === 'audio' ||
          mediaType === 'video' ||
          mediaType === 'pdf'
            ? URL.createObjectURL(file)
            : null;
        return {
          id: `${file.name}-${file.size}-${file.lastModified}-${Math.random().toString(36).slice(2)}`,
          file,
          mediaType,
          previewUrl,
          allowDownload: false,
        };
      });
      setFiles((prev) => [...prev, ...added]);
    }

    if (rejected.length > 0) {
      setFeedback({
        type: 'error',
        message: `Exceeds ${maxUploadMb} MB limit: ${rejected.join(', ')}.`,
      });
    } else {
      setFeedback(null);
    }
  };

  const removeFile = (id: string) => {
    setFiles((prev) => {
      const target = prev.find((f) => f.id === id);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((f) => f.id !== id);
    });
  };

  const toggleFileDownload = (id: string, next: boolean) => {
    setFiles((prev) =>
      prev.map((f) => (f.id === id ? { ...f, allowDownload: next } : f))
    );
  };

  const clearAllFiles = () => {
    setFiles((prev) => {
      for (const item of prev) {
        if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
      }
      return [];
    });
  };

  const toggleBatch = (batchId: string) => {
    setSelectedBatchIds((prev) =>
      prev.includes(batchId) ? prev.filter((id) => id !== batchId) : [...prev, batchId]
    );
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (e.dataTransfer.files?.length) {
      addFiles(e.dataTransfer.files);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (!courseId) {
      setFeedback({ type: 'error', message: 'Please select a course.' });
      return;
    }
    if (!title.trim()) {
      setFeedback({ type: 'error', message: 'Title is required.' });
      return;
    }
    if (targetType === 'batch' && selectedBatchIds.length === 0) {
      setFeedback({ type: 'error', message: 'Select at least one batch.' });
      return;
    }
    if (files.length === 0 && !externalUrl.trim()) {
      setFeedback({ type: 'error', message: 'Add at least one file or an external link.' });
      return;
    }

    setUploading(true);
    setUploadStatus(null);
    try {
      const attachments: Array<Record<string, unknown>> = [];

      for (let i = 0; i < files.length; i++) {
        const item = files[i];
        setUploadStatus(`Uploading ${i + 1} of ${files.length}...`);

        const pre = await fetch('/api/resources/presign', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fileName: item.file.name,
            contentType: item.file.type || 'application/octet-stream',
            fileSizeBytes: item.file.size,
            folder: 'resources',
          }),
        });
        const preData = await pre.json();
        if (!pre.ok) {
          setFeedback({
            type: 'error',
            message: preData.error || `Could not prepare upload for "${item.file.name}".`,
          });
          return;
        }

        const put = await fetch(preData.uploadUrl, {
          method: 'PUT',
          headers: { 'Content-Type': item.file.type || 'application/octet-stream' },
          body: item.file,
        });
        if (!put.ok) {
          setFeedback({
            type: 'error',
            message: `Upload failed for "${item.file.name}". Please try again.`,
          });
          return;
        }

        attachments.push({
          mediaType: item.mediaType,
          fileName: item.file.name,
          mimeType: item.file.type || 'application/octet-stream',
          fileSizeBytes: item.file.size,
          r2Key: preData.key,
          allowDownload: item.allowDownload,
        });
      }

      if (externalUrl.trim()) {
        attachments.push({
          mediaType: 'external_link',
          fileName: title.trim(),
          externalUrl: externalUrl.trim(),
          allowDownload: false,
        });
      }

      setUploadStatus('Publishing resource...');
      const res = await fetch('/api/resources', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          courseId,
          title: title.trim(),
          description: desc.trim(),
          allowDownload: files.some((f) => f.allowDownload),
          enrollmentScopeMode: scopeMode,
          targetType,
          batchIds: targetType === 'batch' ? selectedBatchIds : undefined,
          attachments,
        }),
      });

      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setFeedback({ type: 'error', message: d.error || 'Could not publish resource.' });
        return;
      }

      setFeedback({
        type: 'success',
        message: `Resource published with ${attachments.length} attachment${attachments.length === 1 ? '' : 's'}.`,
      });
      setTitle('');
      setDesc('');
      setExternalUrl('');
      setSelectedBatchIds([]);
      clearAllFiles();
      onPublished();
    } finally {
      setUploading(false);
      setUploadStatus(null);
    }
  };

  return (
    <div className="tp-surface-card space-y-5 rounded-3xl p-5 sm:p-7">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--tp-resource-soft)] text-[var(--tp-resource-accent)]">
          <Upload className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-lg font-extrabold text-[var(--tp-ink)]">Publish Resource</h2>
          <p className="text-xs text-[var(--tp-ink-muted)]">
            Share audio, video, PDF, images, or links with your students
          </p>
        </div>
      </div>

      <form noValidate onSubmit={(e) => void handleSubmit(e)} className="space-y-5">
        <InlineFeedback status={feedback} />

        {/* Course + Title */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Course *</Label>
            <CustomSelect
              value={courseId}
              onChange={(val) => {
                setCourseId(val);
                setSelectedBatchIds([]);
              }}
              placeholder="Select course..."
              options={courses.map((c) => ({ value: c.id, label: c.name }))}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Title *</Label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Week 3 Recitation Practice"
              className="h-11 rounded-2xl"
              required
            />
          </div>
        </div>

        {/* Description */}
        <div className="space-y-1.5">
          <Label>Description / Practice Notes</Label>
          <Textarea
            rows={3}
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            placeholder="Optional instructions or notes for students..."
            className="rounded-2xl"
          />
        </div>

        {/* Access Scope & Who gets access */}
        <div className="space-y-4 rounded-2xl bg-[var(--tp-surface-subtle)]/80 p-4 sm:p-5">
          <div className="space-y-2">
            <Label className="text-xs font-bold uppercase tracking-wide text-[var(--tp-ink-muted)]">
              Access Scope *
            </Label>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setTargetType('batch')}
                className={cn(
                  'rounded-full px-4 py-2 text-xs font-bold transition-all',
                  targetType === 'batch'
                    ? 'bg-[var(--tp-cta)] text-white shadow-sm'
                    : 'bg-[var(--tp-surface)] text-[var(--tp-ink)] hover:bg-slate-200/70 dark:hover:bg-slate-800'
                )}
              >
                Specific batches
              </button>
              <button
                type="button"
                onClick={() => setTargetType('course')}
                className={cn(
                  'rounded-full px-4 py-2 text-xs font-bold transition-all',
                  targetType === 'course'
                    ? 'bg-[var(--tp-cta)] text-white shadow-sm'
                    : 'bg-[var(--tp-surface)] text-[var(--tp-ink)] hover:bg-slate-200/70 dark:hover:bg-slate-800'
                )}
              >
                All batches
              </button>
            </div>

            {targetType === 'batch' && (
              <div className="pt-2">
                {!courseId ? (
                  <p className="text-xs text-[var(--tp-ink-muted)]">
                    Select a course above to pick specific batches.
                  </p>
                ) : courseBatches.length === 0 ? (
                  <p className="text-xs text-[var(--tp-ink-muted)]">
                    No batches found for this course.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {courseBatches.map((b) => {
                      const active = selectedBatchIds.includes(b.id);
                      return (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => toggleBatch(b.id)}
                          className={cn(
                            'rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all ring-1',
                            active
                              ? 'bg-sky-500/15 text-sky-700 ring-sky-500/50 dark:text-sky-300'
                              : 'bg-[var(--tp-surface)] text-[var(--tp-ink-muted)] ring-black/6 hover:text-[var(--tp-ink)] dark:ring-white/10'
                          )}
                        >
                          {b.name}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="space-y-2 border-t border-black/6 pt-4 dark:border-white/10">
            <Label className="text-xs font-bold uppercase tracking-wide text-[var(--tp-ink-muted)]">
              Who gets access
            </Label>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setScopeMode('dynamic_all')}
                className={cn(
                  'flex items-center gap-2.5 rounded-2xl px-4 py-3 text-left text-xs font-semibold transition-all ring-1',
                  scopeMode === 'dynamic_all'
                    ? 'bg-[var(--tp-surface)] text-[var(--tp-ink)] ring-[var(--tp-cta)]/60 shadow-xs'
                    : 'bg-[var(--tp-surface)]/50 text-[var(--tp-ink-muted)] ring-transparent hover:bg-[var(--tp-surface)]'
                )}
              >
                <span
                  className={cn(
                    'flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2',
                    scopeMode === 'dynamic_all'
                      ? 'border-[var(--tp-cta)]'
                      : 'border-slate-300 dark:border-slate-600'
                  )}
                >
                  {scopeMode === 'dynamic_all' && (
                    <span className="h-2 w-2 rounded-full bg-[var(--tp-cta)]" />
                  )}
                </span>
                <span>Current and future students</span>
              </button>

              <button
                type="button"
                onClick={() => setScopeMode('snapshot_current')}
                className={cn(
                  'flex items-center gap-2.5 rounded-2xl px-4 py-3 text-left text-xs font-semibold transition-all ring-1',
                  scopeMode === 'snapshot_current'
                    ? 'bg-[var(--tp-surface)] text-[var(--tp-ink)] ring-[var(--tp-cta)]/60 shadow-xs'
                    : 'bg-[var(--tp-surface)]/50 text-[var(--tp-ink-muted)] ring-transparent hover:bg-[var(--tp-surface)]'
                )}
              >
                <span
                  className={cn(
                    'flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2',
                    scopeMode === 'snapshot_current'
                      ? 'border-[var(--tp-cta)]'
                      : 'border-slate-300 dark:border-slate-600'
                  )}
                >
                  {scopeMode === 'snapshot_current' && (
                    <span className="h-2 w-2 rounded-full bg-[var(--tp-cta)]" />
                  )}
                </span>
                <span>Currently enrolled students only</span>
              </button>
            </div>
          </div>
        </div>

        {/* Multi-file Drag & Drop Zone */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label>Files (auto-detected types)</Label>
            {files.length > 0 && (
              <button
                type="button"
                onClick={clearAllFiles}
                className="text-xs font-semibold text-red-600 hover:underline dark:text-red-400"
              >
                Clear all ({files.length})
              </button>
            )}
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => inputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                inputRef.current?.click();
              }
            }}
            className={cn(
              'flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-6 py-8 text-center transition-all',
              isDragging
                ? 'border-[var(--tp-course-accent)] bg-[var(--tp-course-soft)]/60 scale-[1.01]'
                : 'border-slate-300/80 bg-[var(--tp-surface-subtle)]/50 hover:border-[var(--tp-course-accent)]/60 hover:bg-[var(--tp-surface-subtle)] dark:border-slate-700'
            )}
          >
            <input
              ref={inputRef}
              type="file"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.length) addFiles(e.target.files);
                e.target.value = '';
              }}
            />
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--tp-surface)] text-[var(--tp-course-accent)] shadow-xs">
              <Upload className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-[var(--tp-ink)]">
                Drag &amp; drop files here, or{' '}
                <span className="text-[var(--tp-course-accent)] underline underline-offset-2">
                  browse
                </span>
              </p>
              <p className="mt-0.5 text-xs text-[var(--tp-ink-muted)]">
                Audio, video, PDF, or images — multiple files supported, max {maxUploadMb} MB each
              </p>
            </div>
          </div>

          {/* Pre-upload Previews & Per-file Download Toggle */}
          {files.length > 0 && (
            <div className="space-y-2.5 pt-2">
              {files.map((item) => {
                const meta = TYPE_META[item.mediaType];
                const Icon = meta.Icon;
                const canPreviewModal =
                  Boolean(item.previewUrl) &&
                  (item.mediaType === 'image' || item.mediaType === 'pdf');

                return (
                  <div
                    key={item.id}
                    className="space-y-2.5 rounded-2xl bg-[var(--tp-surface-subtle)]/80 p-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        {item.mediaType === 'image' && item.previewUrl ? (
                          <button
                            type="button"
                            onClick={() => setPreviewTarget(item)}
                            className="h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-[var(--tp-surface)] ring-1 ring-black/6 transition-transform hover:scale-105"
                            title="Click to preview image"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={item.previewUrl}
                              alt={item.file.name}
                              className="h-full w-full object-cover"
                            />
                          </button>
                        ) : item.mediaType === 'pdf' && item.previewUrl ? (
                          <button
                            type="button"
                            onClick={() => setPreviewTarget(item)}
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--tp-surface)] text-amber-600 shadow-xs transition-transform hover:scale-105 dark:text-amber-400"
                            title="Click to preview PDF"
                          >
                            <Icon className="h-5 w-5" />
                          </button>
                        ) : (
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--tp-surface)] text-[var(--tp-ink-muted)] shadow-xs">
                            <Icon className="h-5 w-5" />
                          </div>
                        )}
                        <div className="min-w-0">
                          {canPreviewModal ? (
                            <button
                              type="button"
                              onClick={() => setPreviewTarget(item)}
                              className="block max-w-full truncate text-left text-sm font-semibold text-[var(--tp-ink)] hover:text-[var(--tp-course-accent)] hover:underline"
                            >
                              {item.file.name}
                            </button>
                          ) : (
                            <p className="truncate text-sm font-semibold text-[var(--tp-ink)]">
                              {item.file.name}
                            </p>
                          )}
                          <div className="mt-1 flex flex-wrap items-center gap-2">
                            <Badge variant={meta.badgeVariant}>{meta.label}</Badge>
                            <span className="text-[11px] text-[var(--tp-ink-muted)]">
                              {formatBytes(item.file.size)}
                            </span>
                            {canPreviewModal && (
                              <button
                                type="button"
                                onClick={() => setPreviewTarget(item)}
                                className="text-[11px] font-semibold text-[var(--tp-course-accent)] hover:underline"
                              >
                                Preview
                              </button>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-3">
                        <label className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--tp-ink-muted)]">
                          <span>Allow download</span>
                          <Switch
                            checked={item.allowDownload}
                            onCheckedChange={(v) => toggleFileDownload(item.id, v)}
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => removeFile(item.id)}
                          className="shrink-0 rounded-full p-1.5 text-[var(--tp-ink-muted)] transition-colors hover:bg-red-500/10 hover:text-red-600"
                          aria-label={`Remove ${item.file.name}`}
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    {item.mediaType === 'audio' && item.previewUrl && (
                      <audio controls src={item.previewUrl} className="h-9 w-full" />
                    )}
                    {item.mediaType === 'video' && item.previewUrl && (
                      <video
                        controls
                        src={item.previewUrl}
                        className="max-h-48 w-full rounded-xl bg-black"
                      />
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Optional External Link */}
        <div className="space-y-1.5">
          <Label className="inline-flex items-center gap-1.5">
            <Link2 className="h-3.5 w-3.5 text-[var(--tp-ink-muted)]" />
            External Link (Optional)
          </Label>
          <Input
            type="url"
            value={externalUrl}
            onChange={(e) => setExternalUrl(e.target.value)}
            placeholder="https://youtube.com/... or Google Drive URL"
            className="h-11 rounded-2xl"
          />
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 border-t border-black/6 pt-4 dark:border-white/10">
          <Button
            type="submit"
            disabled={uploading}
            className="h-11 rounded-full bg-sky-500 px-7 font-bold text-white shadow-md shadow-sky-500/25 hover:bg-sky-600"
          >
            {uploading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {uploadStatus || 'Publish Resource'}
          </Button>
        </div>
      </form>

      {/* Pre-upload Image / PDF Preview Modal */}
      <Dialog
        open={Boolean(previewTarget)}
        onOpenChange={(open) => !open && setPreviewTarget(null)}
      >
        <DialogContent className="sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle className="truncate pr-6">
              {previewTarget?.file.name}
            </DialogTitle>
          </DialogHeader>
          <div className="pb-6">
            {previewTarget?.mediaType === 'image' && previewTarget.previewUrl && (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={previewTarget.previewUrl}
                alt={previewTarget.file.name}
                className="mx-auto max-h-[68dvh] w-auto rounded-2xl object-contain"
              />
            )}
            {previewTarget?.mediaType === 'pdf' && previewTarget.previewUrl && (
              <iframe
                src={previewTarget.previewUrl}
                title={previewTarget.file.name}
                className="h-[68dvh] w-full rounded-2xl border border-slate-200 dark:border-slate-700"
              />
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
