'use client';

import React, { useEffect, useState } from 'react';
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
  Maximize2,
  X,
} from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { CardSkeleton } from '@/components/ui/skeleton';
import { RelativeTime } from '@/components/shared/relative-time';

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

  const isStaff = user?.role === 'admin' || user?.role === 'teacher';
  const resolvedBack =
    backHref ||
    (user?.role === 'admin'
      ? '/admin/resources'
      : user?.role === 'teacher'
        ? '/teacher/resources'
        : '/dashboard/resources');

  useEffect(() => {
    fetch(`/api/resources/${resourceId}`)
      .then(async (r) => {
        const d = await r.json().catch(() => ({}));
        if (!r.ok) {
          setError(d.error || 'Could not load resource.');
          return;
        }
        setResource(d.resource ?? null);
      })
      .catch(() => setError('Network error.'))
      .finally(() => setLoading(false));
  }, [resourceId]);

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
      <div className="tp-surface-card mx-auto max-w-2xl rounded-3xl p-8 text-center space-y-4">
        <p className="text-sm font-semibold text-red-600">{error || 'Resource not found.'}</p>
        <Link href={resolvedBack}>
          <Button variant="outline" className="rounded-full">
            <ArrowLeft className="mr-1.5 h-4 w-4" /> Back to Resources
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={resolvedBack}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--tp-ink-muted)] hover:text-[var(--tp-ink)]"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Resources
        </Link>

        {isStaff && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void handleCopyLink()}
            className="rounded-full px-4 text-xs font-semibold"
          >
            {copied ? (
              <>
                <Check className="mr-1.5 h-3.5 w-3.5 text-emerald-600" />
                Copied!
              </>
            ) : (
              <>
                <Copy className="mr-1.5 h-3.5 w-3.5" />
                Copy Link
              </>
            )}
          </Button>
        )}
      </div>

      {/* Resource Header Card */}
      <div className="tp-surface-card rounded-3xl p-6 space-y-4">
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

        <div>
          <h1 className="text-2xl font-extrabold text-[var(--tp-ink)]">{resource.title}</h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-[var(--tp-ink-muted)]">
            {resource.authorName && (
              <>
                <span className="font-semibold text-[var(--tp-ink)]">{resource.authorName}</span>
                <span>•</span>
              </>
            )}
            <RelativeTime date={resource.publishedAt} />
          </div>
        </div>

        {resource.description && (
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-[var(--tp-ink-muted)]">
            {resource.description}
          </p>
        )}
      </div>

      {/* Big Preview Cards for Every Attachment */}
      <div className="grid grid-cols-1 gap-5">
        {resource.attachments.map((att) => {
          const Icon = getIcon(att.mediaType);
          const url = att.viewUrl || att.externalUrl;
          const sizeLabel = formatBytes(att.fileSizeBytes);
          const canFullView =
            Boolean(url) &&
            (att.mediaType === 'image' || att.mediaType === 'pdf' || att.mediaType === 'video');

          return (
            <div key={att.id} className="tp-surface-card overflow-hidden rounded-3xl">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/6 px-5 py-4 dark:border-white/10">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--tp-resource-soft)] text-[var(--tp-resource-accent)]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-[var(--tp-ink)]">
                      {att.fileName}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <Badge variant="secondary">{att.mediaType.replace('_', ' ')}</Badge>
                      {sizeLabel && (
                        <span className="text-[11px] text-[var(--tp-ink-muted)]">{sizeLabel}</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {canFullView && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setFullScreenAtt(att)}
                      className="rounded-full text-xs"
                    >
                      <Maximize2 className="mr-1.5 h-3.5 w-3.5" /> Full Size
                    </Button>
                  )}
                  {att.externalUrl && (
                    <a href={att.externalUrl} className="inline-block">
                      <Button size="sm" variant="outline" className="rounded-full text-xs">
                        <ExternalLink className="mr-1.5 h-3.5 w-3.5" /> Open
                      </Button>
                    </a>
                  )}
                  {att.downloadUrl && (
                    <a href={att.downloadUrl} download={att.fileName}>
                      <Button size="sm" className="rounded-full text-xs">
                        <Download className="mr-1.5 h-3.5 w-3.5" /> Download
                      </Button>
                    </a>
                  )}
                </div>
              </div>

              <div className="bg-[var(--tp-surface-subtle)]/40 p-4 sm:p-5">
                {att.mediaType === 'image' && url ? (
                  <button
                    type="button"
                    onClick={() => setFullScreenAtt(att)}
                    className="group relative block w-full overflow-hidden rounded-2xl bg-[var(--tp-surface)] text-center"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={url}
                      alt={att.fileName}
                      className="mx-auto max-h-[540px] w-full object-contain transition-transform duration-200 group-hover:scale-[1.01]"
                    />
                  </button>
                ) : att.mediaType === 'audio' && url ? (
                  <div className="rounded-2xl bg-[var(--tp-surface)] p-4">
                    <audio controls src={url} className="w-full" />
                  </div>
                ) : att.mediaType === 'video' && url ? (
                  <video
                    controls
                    src={url}
                    className="max-h-[540px] w-full rounded-2xl bg-black"
                  />
                ) : att.mediaType === 'pdf' && url ? (
                  <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-700">
                    <iframe
                      src={url}
                      title={att.fileName}
                      className="h-[540px] w-full"
                    />
                  </div>
                ) : att.externalUrl ? (
                  <a
                    href={att.externalUrl}
                    className="flex items-center justify-between gap-3 rounded-2xl bg-[var(--tp-surface)] p-4 text-sm font-semibold text-[var(--tp-course-accent)] hover:underline"
                  >
                    <span className="truncate">{att.externalUrl}</span>
                    <ExternalLink className="h-4 w-4 shrink-0" />
                  </a>
                ) : (
                  <p className="py-4 text-center text-xs text-[var(--tp-ink-muted)]">
                    Preview unavailable for this file.
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Same-tab Full-Size Viewer Overlay */}
      {fullScreenAtt && (fullScreenAtt.viewUrl || fullScreenAtt.externalUrl) && (
        <div className="fixed inset-0 z-50 flex flex-col bg-slate-950/95 backdrop-blur-md">
          <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3 text-white sm:px-6">
            <p className="truncate text-sm font-bold">{fullScreenAtt.fileName}</p>
            <div className="flex shrink-0 items-center gap-2">
              {fullScreenAtt.downloadUrl && (
                <a href={fullScreenAtt.downloadUrl} download={fullScreenAtt.fileName}>
                  <Button size="sm" className="rounded-full text-xs">
                    <Download className="mr-1.5 h-3.5 w-3.5" /> Download
                  </Button>
                </a>
              )}
              <button
                type="button"
                onClick={() => setFullScreenAtt(null)}
                aria-label="Close full size view"
                className="rounded-full bg-white/10 p-2 text-white transition-colors hover:bg-white/20"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>
          <div className="flex flex-1 items-center justify-center overflow-auto p-4">
            {fullScreenAtt.mediaType === 'image' && (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={fullScreenAtt.viewUrl || fullScreenAtt.externalUrl || ''}
                alt={fullScreenAtt.fileName}
                className="max-h-full max-w-full rounded-xl object-contain"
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
