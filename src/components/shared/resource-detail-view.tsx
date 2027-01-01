'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  ExternalLink,
  File as FileIcon,
  FileAudio,
  FileImage,
  FileText,
  FileVideo,
  Info,
  Loader2,
  Maximize2,
  Pencil,
  RotateCcw,
  Trash2,
  X,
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
import { RelativeTime } from '@/components/shared/relative-time';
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
  authorName: string | null;
  enrollmentScopeMode: string;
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

function formatBytes(bytes: number | null): string | null {
  if (!bytes || bytes <= 0) return null;
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function ResourceDetailView({
  resourceId,
  backHref,
}: {
  resourceId: string;
  backHref?: string;
}) {
  const { user } = useAuth();
  const [resource, setResource] = useState<ResourceDetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [fullScreenAtt, setFullScreenAtt] = useState<ResourceDetailAttachment | null>(null);
  const [showInfo, setShowInfo] = useState(false);
  const [zoom, setZoom] = useState(1);

  const [editOpen, setEditOpen] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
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

  const openFullScreen = (att: ResourceDetailAttachment) => {
    setFullScreenAtt(att);
    setShowInfo(false);
    setZoom(1);
  };

  const handleToggleDownload = async (att: ResourceDetailAttachment, nextVal: boolean) => {
    if (!resource) return;
    setResource({
      ...resource,
      attachments: resource.attachments.map((a) =>
        a.id === att.id ? { ...a, allowDownload: nextVal } : a
      ),
    });
    const res = await fetch(`/api/resources/${resource.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        attachmentUpdates: [{ id: att.id, allowDownload: nextVal }],
      }),
    });
    if (!res.ok) {
      void loadResource();
    } else {
      void loadResource();
    }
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
    }
  };

  const openEditModal = () => {
    if (!resource) return;
    setEditTitle(resource.title);
    setEditDesc(resource.description || '');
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
      const res = await fetch(`/api/resources/${resource.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: editTitle.trim(),
          description: editDesc.trim() || null,
          allowDownload: resource.attachments
            .filter((a) => !removeAttIds.includes(a.id))
            .some((a) => Boolean(editAttDownloads[a.id])),
          attachmentUpdates: resource.attachments
            .filter((a) => !removeAttIds.includes(a.id))
            .map((a) => ({ id: a.id, allowDownload: Boolean(editAttDownloads[a.id]) })),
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
          <div className="flex items-center gap-2">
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

      {/* Minimal Header (no outer card clutter) */}
      <div className="space-y-1.5 px-1">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="course">{resource.courseName}</Badge>
          {isStaff && (
            <Badge
              variant={
                resource.enrollmentScopeMode === 'snapshot_current' ? 'warning' : 'success'
              }
            >
              {resource.enrollmentScopeMode === 'snapshot_current'
                ? 'Current students'
                : 'Current & future'}
            </Badge>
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

      {/* Attachments: direct feature if single, clean grid if multiple */}
      <div
        className={cn(
          'grid gap-4',
          isSingle ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2'
        )}
      >
        {resource.attachments.map((att) => {
          const url = att.viewUrl || att.externalUrl;
          const canFullView =
            Boolean(url) &&
            (att.mediaType === 'image' || att.mediaType === 'pdf' || att.mediaType === 'video');

          return (
            <div key={att.id} className="group space-y-2.5">
              {/* Media Surface */}
              <div className="relative overflow-hidden rounded-3xl bg-[var(--tp-surface)] shadow-[var(--tp-shadow-card)]">
                {att.mediaType === 'image' && url ? (
                  <button
                    type="button"
                    onClick={() => openFullScreen(att)}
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
                    className={cn(
                      'w-full bg-black',
                      isSingle ? 'max-h-[70vh]' : 'max-h-[340px]'
                    )}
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
                    onClick={() => openFullScreen(att)}
                    aria-label="Open full size"
                    className="absolute right-3 top-3 rounded-full bg-black/55 p-2 text-white backdrop-blur-md transition-opacity hover:bg-black/75 sm:opacity-0 sm:group-hover:opacity-100"
                  >
                    <Maximize2 className="h-4 w-4" />
                  </button>
                )}
              </div>

              {/* Minimal Action Row below file */}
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
                      <span>Download</span>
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

      {/* Same-tab Full-Size Viewer Overlay with Info button & Scroll Zoom */}
      {fullScreenAtt && (fullScreenAtt.viewUrl || fullScreenAtt.externalUrl) && (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-slate-950/95 backdrop-blur-md"
          onWheel={(e) => {
            if (fullScreenAtt.mediaType !== 'image') return;
            e.preventDefault();
            setZoom((z) => {
              const next = z + (e.deltaY < 0 ? 0.2 : -0.2);
              return Math.min(4, Math.max(1, Number(next.toFixed(2))));
            });
          }}
        >
          <div className="flex items-center justify-end gap-2 px-4 py-3 text-white sm:px-6">
            {fullScreenAtt.mediaType === 'image' && zoom > 1 && (
              <button
                type="button"
                onClick={() => setZoom(1)}
                className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold hover:bg-white/20"
              >
                <RotateCcw className="h-3.5 w-3.5" /> {Math.round(zoom * 100)}%
              </button>
            )}
            {fullScreenAtt.downloadUrl && (
              <a href={fullScreenAtt.downloadUrl} download={fullScreenAtt.fileName}>
                <button
                  type="button"
                  aria-label="Download"
                  className="rounded-full bg-white/10 p-2 text-white transition-colors hover:bg-white/20"
                >
                  <Download className="h-4 w-4" />
                </button>
              </a>
            )}
            <button
              type="button"
              onClick={() => setShowInfo((v) => !v)}
              aria-label="File info"
              className={cn(
                'rounded-full p-2 text-white transition-colors',
                showInfo ? 'bg-white/25' : 'bg-white/10 hover:bg-white/20'
              )}
            >
              <Info className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setFullScreenAtt(null)}
              aria-label="Close full size view"
              className="rounded-full bg-white/10 p-2 text-white transition-colors hover:bg-white/20"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {showInfo && (
            <div className="mx-auto mb-2 max-w-md rounded-2xl bg-white/10 px-4 py-2.5 text-center text-xs text-white/90 backdrop-blur-md">
              <p className="font-semibold">{fullScreenAtt.fileName}</p>
              <p className="mt-0.5 text-white/70">
                {fullScreenAtt.mediaType.replace('_', ' ')}
                {formatBytes(fullScreenAtt.fileSizeBytes)
                  ? ` • ${formatBytes(fullScreenAtt.fileSizeBytes)}`
                  : ''}
              </p>
            </div>
          )}

          <div className="flex flex-1 items-center justify-center overflow-auto p-4">
            {fullScreenAtt.mediaType === 'image' && (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={fullScreenAtt.viewUrl || fullScreenAtt.externalUrl || ''}
                alt={fullScreenAtt.fileName}
                onClick={() => setZoom((z) => (z > 1 ? 1 : 2))}
                style={{ transform: `scale(${zoom})` }}
                className={cn(
                  'max-h-full max-w-full rounded-xl object-contain transition-transform duration-150',
                  zoom > 1 ? 'cursor-zoom-out' : 'cursor-zoom-in'
                )}
              />
            )}
            {fullScreenAtt.mediaType === 'video' && (
              <video
                controls
                autoPlay
                src={fullScreenAtt.viewUrl || fullScreenAtt.externalUrl || ''}
                className="max-h-full max-w-full rounded-xl bg-black"
              />
            )}
            {fullScreenAtt.mediaType === 'pdf' && (
              <iframe
                src={fullScreenAtt.viewUrl || fullScreenAtt.externalUrl || ''}
                title={fullScreenAtt.fileName}
                className="h-full w-full rounded-xl bg-white"
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
