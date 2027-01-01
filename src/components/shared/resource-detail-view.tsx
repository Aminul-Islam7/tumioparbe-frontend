'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Check,
  CloudUpload,
  Copy,
  Download,
  ExternalLink,
  File as FileIcon,
  FileAudio,
  FileImage,
  FileText,
  FileVideo,
  Loader2,
  Maximize2,
  Pencil,
  Trash2,
} from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { InlineFeedback, type FeedbackState } from '@/components/ui/inline-feedback';
import { Input, Label, Textarea } from '@/components/ui/input';
import { CardSkeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { MediaFullscreenViewer } from '@/components/shared/image-zoom-viewer';
import { RelativeTime } from '@/components/shared/relative-time';
import { compressImagePreservingResolution } from '@/lib/storage/compress-image';
import { cn } from '@/lib/utils';

interface ResourceDetailAttachment {
  id: string;
  mediaType: string;
  fileName: string;
  fileSizeBytes: number | null;
  allowDownload: boolean;
  externalUrl: string | null;
  viewUrl: string | null;
  downloadUrl: string | null;
}

interface ResourceDetailData {
  id: string;
  title: string;
  description: string | null;
  courseName: string;
  batchNames?: string[];
  authorName: string | null;
  enrollmentScopeMode: 'dynamic_all' | 'snapshot_current';
  publishedAt: string;
  attachments: ResourceDetailAttachment[];
}

function getIcon(mediaType: string) {
  if (mediaType === 'audio') return FileAudio;
  if (mediaType === 'video') return FileVideo;
  if (mediaType === 'image') return FileImage;
  if (mediaType === 'pdf') return FileText;
  return FileIcon;
}

function detectMediaType(file: File): 'audio' | 'video' | 'image' | 'pdf' | 'file' {
  const mime = (file.type || '').toLowerCase();
  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  if (mime.startsWith('image/') || ['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg'].includes(ext)) {
    return 'image';
  }
  if (mime.startsWith('audio/') || ['mp3', 'wav', 'm4a', 'ogg', 'aac'].includes(ext)) {
    return 'audio';
  }
  if (mime.startsWith('video/') || ['mp4', 'webm', 'mov'].includes(ext)) {
    return 'video';
  }
  if (mime === 'application/pdf' || ext === 'pdf') return 'pdf';
  return 'file';
}

export function ResourceDetailView({
  resourceId,
  backHref,
}: {
  resourceId: string;
  backHref?: string;
}) {
  const { user } = useAuth();
  const addFileInputRef = useRef<HTMLInputElement>(null);
  const [resource, setResource] = useState<ResourceDetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [fullScreenAtt, setFullScreenAtt] = useState<ResourceDetailAttachment | null>(null);
  const [addingFiles, setAddingFiles] = useState(false);
  const [actionFeedback, setActionFeedback] = useState<FeedbackState | null>(null);

  const [editOpen, setEditOpen] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editAllowFuture, setEditAllowFuture] = useState(false);
  const [editAttDownloads, setEditAttDownloads] = useState<Record<string, boolean>>({});
  const [removeAttIds, setRemoveAttIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [editFeedback, setEditFeedback] = useState<FeedbackState | null>(null);

  const isStaff = user?.role === 'admin' || user?.role === 'teacher';
  const resolvedBack =
    backHref ||
    (user?.role === 'admin'
      ? '/admin/resources'
      : user?.role === 'teacher'
        ? '/teacher/resources'
        : '/dashboard/resources');

  const loadResource = useCallback(async () => {
    try {
      const r = await fetch(`/api/resources/${resourceId}`);
      const d = await r.json().catch(() => ({}));
      if (!r.ok) {
        setError(d.error || 'Could not load resource.');
        return;
      }
      setResource(d.resource ?? null);
    } catch {
      setError('Network error.');
    } finally {
      setLoading(false);
    }
  }, [resourceId]);

  useEffect(() => {
    void loadResource();
  }, [loadResource]);

  const handleToggleDownload = async (att: ResourceDetailAttachment, nextVal: boolean) => {
    if (!resource) return;
    setResource({
      ...resource,
      attachments: resource.attachments.map((a) =>
        a.id === att.id ? { ...a, allowDownload: nextVal } : a
      ),
    });
    await fetch(`/api/resources/${resource.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        attachmentUpdates: [{ id: att.id, allowDownload: nextVal }],
      }),
    });
    void loadResource();
  };

  const handleToggleFutureScope = async (allowFuture: boolean) => {
    if (!resource) return;
    const nextMode = allowFuture ? 'dynamic_all' : 'snapshot_current';
    setResource({ ...resource, enrollmentScopeMode: nextMode });
    await fetch(`/api/resources/${resource.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enrollmentScopeMode: nextMode }),
    });
    void loadResource();
  };

  const handleQuickDeleteAttachment = async (attId: string) => {
    if (!resource) return;
    const res = await fetch(`/api/resources/${resource.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ removeAttachmentIds: [attId] }),
    });
    if (res.ok) {
      void loadResource();
    } else {
      setActionFeedback({ type: 'error', message: 'Could not remove file.' });
    }
  };

  const handleAddFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0 || !resource) return;
    setAddingFiles(true);
    setActionFeedback(null);
    try {
      const added: Array<Record<string, unknown>> = [];
      for (const rawFile of Array.from(fileList)) {
        const mediaType = detectMediaType(rawFile);
        const fileToUpload =
          mediaType === 'image' ? await compressImagePreservingResolution(rawFile) : rawFile;

        const pre = await fetch('/api/resources/presign', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fileName: fileToUpload.name,
            contentType: fileToUpload.type || 'application/octet-stream',
            fileSizeBytes: fileToUpload.size,
            folder: 'resources',
          }),
        });
        const preData = await pre.json();
        if (!pre.ok) {
          setActionFeedback({
            type: 'error',
            message: preData.error || `Could not prepare upload for "${rawFile.name}".`,
          });
          return;
        }
        const put = await fetch(preData.uploadUrl, {
          method: 'PUT',
          headers: { 'Content-Type': fileToUpload.type || 'application/octet-stream' },
          body: fileToUpload,
        });
        if (!put.ok) {
          setActionFeedback({
            type: 'error',
            message: `Upload failed for "${rawFile.name}".`,
          });
          return;
        }
        added.push({
          mediaType,
          fileName: fileToUpload.name,
          mimeType: fileToUpload.type || 'application/octet-stream',
          fileSizeBytes: fileToUpload.size,
          r2Key: preData.key,
          allowDownload: false,
        });
      }

      const patchRes = await fetch(`/api/resources/${resource.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ addAttachments: added }),
      });
      if (!patchRes.ok) {
        setActionFeedback({ type: 'error', message: 'Could not save uploaded files.' });
        return;
      }
      await loadResource();
    } catch {
      setActionFeedback({ type: 'error', message: 'Network error while uploading files.' });
    } finally {
      setAddingFiles(false);
      if (addFileInputRef.current) addFileInputRef.current.value = '';
    }
  };

  const openEditModal = () => {
    if (!resource) return;
    setEditTitle(resource.title);
    setEditDesc(resource.description || '');
    setEditAllowFuture(resource.enrollmentScopeMode === 'dynamic_all');
    const dlMap: Record<string, boolean> = {};
    for (const a of resource.attachments) {
      dlMap[a.id] = Boolean(a.allowDownload);
    }
    setEditAttDownloads(dlMap);
    setRemoveAttIds([]);
    setEditFeedback(null);
    setEditOpen(true);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resource) return;
    if (editTitle.trim().length < 2) {
      setEditFeedback({ type: 'error', message: 'Title must be at least 2 characters.' });
      return;
    }
    setSaving(true);
    setEditFeedback(null);
    try {
      const remaining = resource.attachments.filter((a) => !removeAttIds.includes(a.id));
      const res = await fetch(`/api/resources/${resource.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: editTitle.trim(),
          description: editDesc.trim() || null,
          enrollmentScopeMode: editAllowFuture ? 'dynamic_all' : 'snapshot_current',
          allowDownload: remaining.some((a) => Boolean(editAttDownloads[a.id])),
          attachmentUpdates: remaining.map((a) => ({
            id: a.id,
            allowDownload: Boolean(editAttDownloads[a.id]),
          })),
          removeAttachmentIds: removeAttIds,
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setEditFeedback({ type: 'error', message: d.error || 'Could not save changes.' });
        return;
      }
      setEditOpen(false);
      await loadResource();
    } catch {
      setEditFeedback({ type: 'error', message: 'Network error while saving.' });
    } finally {
      setSaving(false);
    }
  };

  const handleCopyLink = async () => {
    try {
      const shareUrl = `${window.location.origin}/resources/${resourceId}`;
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  if (loading) return <CardSkeleton />;

  if (error || !resource) {
    return (
      <div className="mx-auto max-w-2xl space-y-4 rounded-3xl bg-[var(--tp-surface)] p-8 text-center shadow-[var(--tp-shadow-card)]">
        <p className="text-sm font-semibold text-red-600">{error || 'Resource not found.'}</p>
        <Link href={resolvedBack}>
          <Button variant="outline" className="rounded-full">
            <ArrowLeft className="mr-1.5 h-4 w-4" /> Back to Resources
          </Button>
        </Link>
      </div>
    );
  }

  const isSingle = resource.attachments.length === 1;
  const SingleIcon = isSingle ? getIcon(resource.attachments[0].mediaType) : null;

  return (
    <div className="space-y-5">
      {/* Minimal Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={resolvedBack}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--tp-ink-muted)] hover:text-[var(--tp-ink)]"
        >
          <ArrowLeft className="h-4 w-4" /> Resources
        </Link>

        {isStaff && (
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={addFileInputRef}
              type="file"
              multiple
              className="hidden"
              onChange={(e) => void handleAddFiles(e.target.files)}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={addingFiles}
              onClick={() => addFileInputRef.current?.click()}
              className="rounded-full px-3.5 text-xs font-semibold"
            >
              {addingFiles ? (
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              ) : (
                <CloudUpload className="mr-1.5 h-3.5 w-3.5" />
              )}
              {addingFiles ? 'Uploading...' : 'Add Files'}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={openEditModal}
              className="rounded-full px-3.5 text-xs font-semibold"
            >
              <Pencil className="mr-1.5 h-3.5 w-3.5" />
              Edit
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void handleCopyLink()}
              className="rounded-full px-3.5 text-xs font-semibold"
            >
              {copied ? (
                <>
                  <Check className="mr-1.5 h-3.5 w-3.5 text-emerald-600" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="mr-1.5 h-3.5 w-3.5" />
                  Copy Link
                </>
              )}
            </Button>
          </div>
        )}
      </div>

      {/* Minimal Header */}
      <div className="space-y-1.5 px-1">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="course">{resource.courseName}</Badge>
          {resource.batchNames &&
            resource.batchNames.map((bn) => (
              <Badge key={bn} variant="secondary">
                {bn}
              </Badge>
            ))}
          {isStaff && (
            <label className="ml-1 inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[var(--tp-surface-subtle)] px-2.5 py-1 text-[11px] font-medium text-[var(--tp-ink-muted)]">
              <span>Future students</span>
              <Switch
                checked={resource.enrollmentScopeMode === 'dynamic_all'}
                onCheckedChange={(v) => void handleToggleFutureScope(v)}
              />
            </label>
          )}
        </div>
        <div className="flex items-center gap-2.5 pt-1">
          {SingleIcon && (
            <SingleIcon className="h-6 w-6 shrink-0 text-[var(--tp-resource-accent)]" />
          )}
          <h1 className="text-2xl font-extrabold text-[var(--tp-ink)]">{resource.title}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-[var(--tp-ink-muted)]">
          {resource.authorName && (
            <>
              <span className="font-semibold text-[var(--tp-ink)]">{resource.authorName}</span>
              <span>•</span>
            </>
          )}
          <RelativeTime date={resource.publishedAt} />
        </div>
        {resource.description && (
          <p className="max-w-3xl whitespace-pre-wrap pt-1 text-sm leading-relaxed text-[var(--tp-ink-muted)]">
            {resource.description}
          </p>
        )}
      </div>

      {actionFeedback && <InlineFeedback status={actionFeedback} />}

      {/* Attachments: direct feature if single, clean grid if multiple */}
      <div className={cn('grid gap-4', isSingle ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2')}>
        {resource.attachments.map((att) => {
          const url = att.viewUrl || att.externalUrl;
          const canFullView =
            Boolean(url) &&
            (att.mediaType === 'image' || att.mediaType === 'pdf' || att.mediaType === 'video');

          return (
            <div key={att.id} className="group space-y-2.5">
              <div className="relative overflow-hidden rounded-3xl bg-[var(--tp-surface)] shadow-[var(--tp-shadow-card)]">
                {att.mediaType === 'image' && url ? (
                  <button
                    type="button"
                    onClick={() => setFullScreenAtt(att)}
                    className="block w-full cursor-zoom-in bg-[var(--tp-surface-subtle)]/30 text-center"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={url}
                      alt={att.fileName}
                      className={cn(
                        'mx-auto w-full object-contain transition-transform duration-200 group-hover:scale-[1.01]',
                        isSingle ? 'max-h-[70vh]' : 'max-h-[340px]'
                      )}
                    />
                  </button>
                ) : att.mediaType === 'audio' && url ? (
                  <div className="p-5">
                    <audio controls src={url} className="w-full" />
                  </div>
                ) : att.mediaType === 'video' && url ? (
                  <video
                    controls
                    src={url}
                    className={cn('w-full bg-black', isSingle ? 'max-h-[70vh]' : 'max-h-[340px]')}
                  />
                ) : att.mediaType === 'pdf' && url ? (
                  <iframe
                    src={url}
                    title={att.fileName}
                    className={cn('w-full bg-white', isSingle ? 'h-[70vh]' : 'h-[360px]')}
                  />
                ) : att.externalUrl ? (
                  <a
                    href={att.externalUrl}
                    className="flex items-center justify-between gap-3 p-5 text-sm font-semibold text-[var(--tp-course-accent)] hover:underline"
                  >
                    <span className="truncate">{att.externalUrl}</span>
                    <ExternalLink className="h-4 w-4 shrink-0" />
                  </a>
                ) : (
                  <p className="p-8 text-center text-xs text-[var(--tp-ink-muted)]">
                    Preview unavailable.
                  </p>
                )}

                {canFullView && (
                  <button
                    type="button"
                    onClick={() => setFullScreenAtt(att)}
                    aria-label="Open full size"
                    className="absolute right-3 top-3 rounded-full bg-black/55 p-2 text-white backdrop-blur-md transition-opacity hover:bg-black/75 sm:opacity-0 sm:group-hover:opacity-100"
                  >
                    <Maximize2 className="h-4 w-4" />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                {!isSingle ? (
                  <span className="min-w-0 truncate text-xs font-medium text-[var(--tp-ink-muted)]">
                    {att.fileName}
                  </span>
                ) : (
                  <span />
                )}

                <div className="flex flex-wrap items-center gap-2">
                  {isStaff && !att.externalUrl && (
                    <label className="flex cursor-pointer items-center gap-1.5 text-xs text-[var(--tp-ink-muted)]">
                      <span>Student download</span>
                      <Switch
                        checked={Boolean(att.allowDownload)}
                        onCheckedChange={(v) => void handleToggleDownload(att, v)}
                      />
                    </label>
                  )}
                  {att.downloadUrl && (
                    <a href={att.downloadUrl} download={att.fileName}>
                      <Button size="sm" variant="outline" className="h-8 rounded-full px-3 text-xs">
                        <Download className="mr-1.5 h-3.5 w-3.5" /> Download
                      </Button>
                    </a>
                  )}
                  {isStaff && (
                    <button
                      type="button"
                      onClick={() => void handleQuickDeleteAttachment(att.id)}
                      aria-label="Remove file"
                      className="rounded-full p-1.5 text-red-500 transition-colors hover:bg-red-500/10"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Edit Resource Modal */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit Resource</DialogTitle>
          </DialogHeader>
          <form id="edit-resource-form" onSubmit={handleSaveEdit} className="space-y-4 pb-2">
            <div className="space-y-1.5">
              <Label htmlFor="edit-resource-title">Title</Label>
              <Input
                id="edit-resource-title"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-resource-desc">Description</Label>
              <Textarea
                id="edit-resource-desc"
                rows={3}
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
                placeholder="Optional notes..."
              />
            </div>
            <div className="flex items-center justify-between rounded-2xl bg-[var(--tp-surface-subtle)] px-4 py-3">
              <span className="text-xs font-semibold text-[var(--tp-ink)]">
                Also give access to future students
              </span>
              <Switch checked={editAllowFuture} onCheckedChange={setEditAllowFuture} />
            </div>
            {resource.attachments.filter((a) => !removeAttIds.includes(a.id)).length > 0 && (
              <div className="space-y-2">
                <Label>Files</Label>
                <div className="space-y-2">
                  {resource.attachments
                    .filter((a) => !removeAttIds.includes(a.id))
                    .map((att) => (
                      <div
                        key={att.id}
                        className="flex items-center justify-between gap-2 rounded-2xl bg-[var(--tp-surface-subtle)] px-3.5 py-2.5 text-xs"
                      >
                        <span className="min-w-0 truncate font-semibold text-[var(--tp-ink)]">
                          {att.fileName}
                        </span>
                        <div className="flex shrink-0 items-center gap-3">
                          {!att.externalUrl && (
                            <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-[var(--tp-ink-muted)]">
                              <span>Download</span>
                              <Switch
                                checked={Boolean(editAttDownloads[att.id])}
                                onCheckedChange={(v) =>
                                  setEditAttDownloads((prev) => ({ ...prev, [att.id]: v }))
                                }
                              />
                            </label>
                          )}
                          <button
                            type="button"
                            aria-label="Remove attachment"
                            onClick={() => setRemoveAttIds((prev) => [...prev, att.id])}
                            className="text-red-500 hover:text-red-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            )}
            {editFeedback && <InlineFeedback status={editFeedback} />}
          </form>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditOpen(false)}
              className="rounded-full"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="edit-resource-form"
              disabled={saving}
              className="rounded-full"
            >
              {saving && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Same-tab Full-Size Viewer (Ctrl+Scroll, pinch zoom, pointer-centered, drag pan, 1x–16x) */}
      {fullScreenAtt && (fullScreenAtt.viewUrl || fullScreenAtt.externalUrl) && (
        <MediaFullscreenViewer
          attachment={fullScreenAtt}
          onClose={() => setFullScreenAtt(null)}
        />
      )}
    </div>
  );
}
