'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Check,
  CloudUpload,
  Copy,
  ExternalLink,
  File as FileIcon,
  FileAudio,
  FileImage,
  FileText,
  FileVideo,
  Loader2,
  Pencil,
  Share2,
  Shield,
  X,
} from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { InlineFeedback, type FeedbackState } from '@/components/ui/inline-feedback';
import { Input, Textarea } from '@/components/ui/input';
import { CardSkeleton } from '@/components/ui/skeleton';
import { FileActionsMenu } from '@/components/shared/file-actions-menu';
import { MediaFullscreenViewer } from '@/components/shared/image-zoom-viewer';
import { UpdateAccessDialog } from '@/components/shared/resource-access-dialogs';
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
  const [accessOpen, setAccessOpen] = useState(false);
  const [deleteAttTarget, setDeleteAttTarget] = useState<ResourceDetailAttachment | null>(null);
  const [deletingAtt, setDeletingAtt] = useState(false);

  // Inline title & description editing
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');
  const [savingTitle, setSavingTitle] = useState(false);

  const [editingDesc, setEditingDesc] = useState(false);
  const [descDraft, setDescDraft] = useState('');
  const [savingDesc, setSavingDesc] = useState(false);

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

  const handleSaveTitle = async () => {
    if (!resource || titleDraft.trim().length < 2) {
      setActionFeedback({ type: 'error', message: 'Title must be at least 2 characters.' });
      return;
    }
    setSavingTitle(true);
    setActionFeedback(null);
    try {
      const res = await fetch(`/api/resources/${resource.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: titleDraft.trim() }),
      });
      if (!res.ok) {
        setActionFeedback({ type: 'error', message: 'Could not update title.' });
        return;
      }
      setEditingTitle(false);
      await loadResource();
    } finally {
      setSavingTitle(false);
    }
  };

  const handleSaveDesc = async () => {
    if (!resource) return;
    setSavingDesc(true);
    setActionFeedback(null);
    try {
      const res = await fetch(`/api/resources/${resource.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ description: descDraft.trim() || null }),
      });
      if (!res.ok) {
        setActionFeedback({ type: 'error', message: 'Could not update description.' });
        return;
      }
      setEditingDesc(false);
      await loadResource();
    } finally {
      setSavingDesc(false);
    }
  };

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

  const handleConfirmDeleteAttachment = async () => {
    if (!resource || !deleteAttTarget) return;
    setDeletingAtt(true);
    try {
      const res = await fetch(`/api/resources/${resource.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ removeAttachmentIds: [deleteAttTarget.id] }),
      });
      if (res.ok) {
        setDeleteAttTarget(null);
        void loadResource();
      } else {
        setActionFeedback({ type: 'error', message: 'Could not remove file.' });
      }
    } finally {
      setDeletingAtt(false);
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

  const handleCopyLink = async () => {
    try {
      const shareUrl = `${window.location.origin}/resources/${resourceId}`;
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleShare = async () => {
    if (!resource) return;
    const shareUrl = `${window.location.origin}/resources/${resourceId}`;
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: resource.title,
          text: resource.description || `Check out "${resource.title}" on Tumio Parbe`,
          url: shareUrl,
        });
        return;
      } catch {
        // user cancelled or unavailable, fallback to copy
      }
    }
    await handleCopyLink();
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
              onClick={() => setAccessOpen(true)}
              className="rounded-full px-3.5 text-xs font-semibold"
            >
              <Shield className="mr-1.5 h-3.5 w-3.5" />
              Update Access
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void handleShare()}
              className="rounded-full px-3.5 text-xs font-semibold"
            >
              <Share2 className="mr-1.5 h-3.5 w-3.5" />
              Share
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

      {/* Minimal Header with inline pencil editing */}
      <div className="space-y-1.5 px-1">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="course">{resource.courseName}</Badge>
          {resource.batchNames &&
            resource.batchNames.map((bn) => (
              <Badge key={bn} variant="secondary">
                {bn}
              </Badge>
            ))}
        </div>

        {/* Title + Inline Pencil */}
        {editingTitle ? (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Input
              value={titleDraft}
              onChange={(e) => setTitleDraft(e.target.value)}
              className="h-10 max-w-lg text-lg font-bold"
              autoFocus
            />
            <Button
              size="sm"
              disabled={savingTitle}
              onClick={() => void handleSaveTitle()}
              className="rounded-full px-4"
            >
              {savingTitle ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Save'}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setEditingTitle(false)}
              className="h-8 w-8 rounded-full p-0"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        ) : (
          <div className="flex items-center gap-2 pt-1">
            {SingleIcon && (
              <SingleIcon className="h-6 w-6 shrink-0 text-[var(--tp-resource-accent)]" />
            )}
            <h1 className="text-2xl font-extrabold text-[var(--tp-ink)]">{resource.title}</h1>
            {isStaff && (
              <button
                type="button"
                aria-label="Edit title"
                onClick={() => {
                  setTitleDraft(resource.title);
                  setEditingTitle(true);
                }}
                className="rounded-full p-1.5 text-[var(--tp-ink-muted)] transition-colors hover:bg-[var(--tp-surface-subtle)] hover:text-[var(--tp-ink)]"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-1.5 text-xs text-[var(--tp-ink-muted)]">
          {resource.authorName && (
            <>
              <span className="font-semibold text-[var(--tp-ink)]">{resource.authorName}</span>
              <span>•</span>
            </>
          )}
          <RelativeTime date={resource.publishedAt} />
          {isStaff && (
            <>
              <span>•</span>
              <span>
                {resource.enrollmentScopeMode === 'dynamic_all'
                  ? 'Available to future students'
                  : 'Not available to future students'}
              </span>
            </>
          )}
        </div>

        {/* Description + Inline Pencil */}
        {editingDesc ? (
          <div className="max-w-2xl space-y-2 pt-2">
            <Textarea
              rows={3}
              value={descDraft}
              onChange={(e) => setDescDraft(e.target.value)}
              placeholder="Add description or practice notes..."
              autoFocus
            />
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                disabled={savingDesc}
                onClick={() => void handleSaveDesc()}
                className="rounded-full px-4"
              >
                {savingDesc ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Save'}
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setEditingDesc(false)}
                className="rounded-full px-4"
              >
                Cancel
              </Button>
            </div>
          </div>
        ) : resource.description ? (
          <div className="flex items-start gap-2 pt-1">
            <p className="max-w-3xl whitespace-pre-wrap text-sm leading-relaxed text-[var(--tp-ink-muted)]">
              {resource.description}
            </p>
            {isStaff && (
              <button
                type="button"
                aria-label="Edit description"
                onClick={() => {
                  setDescDraft(resource.description || '');
                  setEditingDesc(true);
                }}
                className="mt-0.5 shrink-0 rounded-full p-1 text-[var(--tp-ink-muted)] transition-colors hover:bg-[var(--tp-surface-subtle)] hover:text-[var(--tp-ink)]"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        ) : isStaff ? (
          <button
            type="button"
            onClick={() => {
              setDescDraft('');
              setEditingDesc(true);
            }}
            className="inline-flex items-center gap-1 pt-1 text-xs font-medium text-[var(--tp-ink-muted)] hover:text-[var(--tp-ink)]"
          >
            <Pencil className="h-3 w-3" /> Add description
          </button>
        ) : null}
      </div>

      {actionFeedback && <InlineFeedback status={actionFeedback} />}

      {/* Attachments: direct feature if single, clean grid if multiple */}
      <div className={cn('grid gap-4', isSingle ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2')}>
        {resource.attachments.map((att) => {
          const url = att.viewUrl || att.externalUrl;

          return (
            <div key={att.id} className="group space-y-2">
              <div className="relative overflow-hidden rounded-3xl bg-[var(--tp-surface)] shadow-[var(--tp-shadow-card)]">
                {att.mediaType === 'image' && url ? (
                  <div
                    className={cn(
                      'relative overflow-hidden bg-slate-900/10',
                      isSingle ? 'h-[65vh] max-h-[680px]' : 'h-[320px]'
                    )}
                  >
                    {/* Ambient edge-color backdrop */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={url}
                      alt=""
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 h-full w-full scale-125 object-cover opacity-70 blur-2xl saturate-150"
                    />
                    <button
                      type="button"
                      onClick={() => setFullScreenAtt(att)}
                      className="relative z-10 flex h-full w-full cursor-pointer items-center justify-center"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={url}
                        alt={att.fileName}
                        className="max-h-full max-w-full object-contain transition-transform duration-200 group-hover:scale-[1.01]"
                      />
                    </button>
                  </div>
                ) : att.mediaType === 'audio' && url ? (
                  <div className="p-5 pr-14">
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

                {!att.externalUrl && (
                  <div className="absolute right-3 top-3 z-20">
                    <FileActionsMenu
                      isStaff={isStaff}
                      fileName={att.fileName}
                      downloadUrl={att.downloadUrl}
                      allowDownload={att.allowDownload}
                      onToggleAllowDownload={(v) => void handleToggleDownload(att, v)}
                      onDelete={() => setDeleteAttTarget(att)}
                    />
                  </div>
                )}
              </div>

              {!isSingle && (
                <p className="truncate px-1 text-xs font-medium text-[var(--tp-ink-muted)]">
                  {att.fileName}
                </p>
              )}
            </div>
          );
        })}
      </div>

      <UpdateAccessDialog
        resourceId={resource.id}
        resourceTitle={resource.title}
        currentMode={resource.enrollmentScopeMode}
        open={accessOpen}
        onOpenChange={setAccessOpen}
        onUpdated={() => void loadResource()}
      />

      <ConfirmDialog
        open={Boolean(deleteAttTarget)}
        onOpenChange={(open) => !open && setDeleteAttTarget(null)}
        title="Delete File"
        description={
          <>
            Remove <strong>{deleteAttTarget?.fileName}</strong> from this resource? This file will
            be permanently deleted from storage.
          </>
        }
        confirmLabel="Delete File"
        loading={deletingAtt}
        onConfirm={handleConfirmDeleteAttachment}
      />

      {fullScreenAtt && (fullScreenAtt.viewUrl || fullScreenAtt.externalUrl) && (
        <MediaFullscreenViewer
          attachment={fullScreenAtt}
          onClose={() => setFullScreenAtt(null)}
        />
      )}
    </div>
  );
}
