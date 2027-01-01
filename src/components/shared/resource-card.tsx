'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Download,
  ExternalLink,
  File as FileIcon,
  FileAudio,
  FileImage,
  FileText,
  FileVideo,
  Info,
  Maximize2,
  RotateCcw,
  X,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { RelativeTime } from '@/components/shared/relative-time';
import { cn } from '@/lib/utils';

export interface ResourceCardAttachment {
  id: string;
  mediaType: string;
  fileName: string;
  fileSizeBytes: number | null;
  externalUrl: string | null;
  allowDownload: boolean;
  viewUrl?: string | null;
  downloadUrl?: string | null;
}

export interface ResourceCardItem {
  id: string;
  courseId: string;
  courseName?: string;
  courseNameBn?: string | null;
  batchNames?: string[];
  authorName?: string | null;
  title: string;
  description: string | null;
  enrollmentScopeMode?: string;
  publishedAt: string;
  attachments: ResourceCardAttachment[];
}

function getFormatIcon(mediaType?: string) {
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

export function ResourceCard({
  resource,
  locale = 'en',
  showScopeBadge = false,
  actions,
}: {
  resource: ResourceCardItem;
  locale?: string;
  showScopeBadge?: boolean;
  actions?: React.ReactNode;
}) {
  const [viewerAtt, setViewerAtt] = useState<ResourceCardAttachment | null>(null);
  const [showInfo, setShowInfo] = useState(false);
  const [zoom, setZoom] = useState(1);

  const isSingle = resource.attachments.length === 1;
  const singleAtt = isSingle ? resource.attachments[0] : null;
  const HeaderIcon = singleAtt ? getFormatIcon(singleAtt.mediaType) : null;
  const courseLabel =
    locale === 'bn' && resource.courseNameBn ? resource.courseNameBn : resource.courseName;
  const batchLabel =
    resource.batchNames && resource.batchNames.length > 0
      ? resource.batchNames.join(', ')
      : null;

  const openViewer = (att: ResourceCardAttachment) => {
    setViewerAtt(att);
    setShowInfo(false);
    setZoom(1);
  };

  return (
    <>
      <div className="tp-surface-card flex flex-col overflow-hidden rounded-3xl">
        {/* Header Metadata */}
        <div className="flex items-start justify-between gap-3 px-5 pt-4 pb-3">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              {courseLabel && <Badge variant="course">{courseLabel}</Badge>}
              {batchLabel && <Badge variant="secondary">{batchLabel}</Badge>}
              {showScopeBadge && resource.enrollmentScopeMode && (
                <Badge
                  variant={
                    resource.enrollmentScopeMode === 'snapshot_current' ? 'warning' : 'success'
                  }
                >
                  {resource.enrollmentScopeMode === 'snapshot_current' ? 'Snapshot' : 'Dynamic'}
                </Badge>
              )}
            </div>

            <Link
              href={`/resources/${resource.id}`}
              className="group flex items-center gap-2 pt-0.5"
            >
              {HeaderIcon && (
                <HeaderIcon className="h-4 w-4 shrink-0 text-[var(--tp-resource-accent)]" />
              )}
              <h3 className="truncate text-base font-extrabold text-[var(--tp-ink)] group-hover:text-[var(--tp-resource-accent)]">
                {resource.title}
              </h3>
            </Link>

            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--tp-ink-muted)]">
              {resource.authorName && (
                <>
                  <span className="font-semibold text-[var(--tp-ink)]">
                    {resource.authorName}
                  </span>
                  <span>•</span>
                </>
              )}
              <RelativeTime date={resource.publishedAt} />
            </div>
          </div>

          {actions && <div className="flex shrink-0 items-center gap-1.5">{actions}</div>}
        </div>

        {/* File Previews Body (no nested card for single file) */}
        {resource.attachments.length > 0 && (
          <div
            className={cn(
              isSingle
                ? 'px-0 pb-0'
                : 'grid grid-cols-2 gap-2 px-4 pb-4'
            )}
          >
            {resource.attachments.map((att) => {
              const url = att.viewUrl || att.externalUrl;
              const canOpen =
                Boolean(url) &&
                (att.mediaType === 'image' || att.mediaType === 'pdf' || att.mediaType === 'video');

              if (att.mediaType === 'image' && url) {
                return (
                  <div
                    key={att.id}
                    className={cn(
                      'group relative overflow-hidden bg-[var(--tp-surface-subtle)]/40',
                      isSingle ? 'max-h-[360px]' : 'aspect-video rounded-2xl'
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => openViewer(att)}
                      className="block h-full w-full cursor-zoom-in"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={url}
                        alt={att.fileName}
                        className={cn(
                          'w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]',
                          isSingle ? 'max-h-[360px] object-contain' : 'h-full'
                        )}
                      />
                    </button>
                    {canOpen && (
                      <button
                        type="button"
                        onClick={() => openViewer(att)}
                        aria-label="Full size"
                        className="absolute right-2.5 top-2.5 rounded-full bg-black/55 p-1.5 text-white backdrop-blur-md transition-opacity hover:bg-black/75 sm:opacity-0 sm:group-hover:opacity-100"
                      >
                        <Maximize2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                    {isSingle && att.downloadUrl && (
                      <a
                        href={att.downloadUrl}
                        download={att.fileName}
                        aria-label="Download"
                        className="absolute bottom-2.5 right-2.5 rounded-full bg-black/55 p-2 text-white backdrop-blur-md hover:bg-black/75"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </div>
                );
              }

              if (att.mediaType === 'audio' && url) {
                return (
                  <div
                    key={att.id}
                    className={cn(
                      'flex items-center gap-2 bg-[var(--tp-surface-subtle)]/50',
                      isSingle ? 'px-5 py-4' : 'col-span-2 rounded-2xl px-3.5 py-2.5'
                    )}
                  >
                    <audio controls src={url} className="w-full" />
                    {isSingle && att.downloadUrl && (
                      <a
                        href={att.downloadUrl}
                        download={att.fileName}
                        aria-label="Download"
                        className="shrink-0 rounded-full p-2 text-[var(--tp-ink-muted)] hover:bg-[var(--tp-surface-subtle)] hover:text-[var(--tp-ink)]"
                      >
                        <Download className="h-4 w-4" />
                      </a>
                    )}
                  </div>
                );
              }

              if (att.mediaType === 'video' && url) {
                return (
                  <div
                    key={att.id}
                    className={cn(
                      'relative overflow-hidden bg-black',
                      isSingle ? 'max-h-[360px]' : 'aspect-video rounded-2xl'
                    )}
                  >
                    <video
                      controls
                      src={url}
                      className={cn('w-full', isSingle ? 'max-h-[360px]' : 'h-full object-cover')}
                    />
                  </div>
                );
              }

              if (att.mediaType === 'pdf' && url) {
                return (
                  <div
                    key={att.id}
                    className={cn(
                      'group relative overflow-hidden bg-white',
                      isSingle ? 'h-[300px]' : 'h-[140px] rounded-2xl'
                    )}
                  >
                    <iframe src={url} title={att.fileName} className="h-full w-full" />
                    <button
                      type="button"
                      onClick={() => openViewer(att)}
                      aria-label="Open PDF full screen"
                      className="absolute right-2.5 top-2.5 rounded-full bg-black/60 p-1.5 text-white backdrop-blur-md hover:bg-black/80"
                    >
                      <Maximize2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              }

              if (att.externalUrl) {
                return (
                  <a
                    key={att.id}
                    href={att.externalUrl}
                    className={cn(
                      'flex items-center justify-between gap-2 bg-[var(--tp-surface-subtle)]/50 px-5 py-3 text-xs font-semibold text-[var(--tp-course-accent)] hover:underline',
                      !isSingle && 'col-span-2 rounded-2xl'
                    )}
                  >
                    <span className="truncate">{att.externalUrl}</span>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                  </a>
                );
              }

              return null;
            })}
          </div>
        )}
      </div>

      {/* Same-tab Full-Size Preview Viewer (with info toggle & scroll zoom) */}
      {viewerAtt && (viewerAtt.viewUrl || viewerAtt.externalUrl) && (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-slate-950/95 backdrop-blur-md"
          onWheel={(e) => {
            if (viewerAtt.mediaType !== 'image') return;
            e.preventDefault();
            setZoom((z) => {
              const next = z + (e.deltaY < 0 ? 0.2 : -0.2);
              return Math.min(4, Math.max(1, Number(next.toFixed(2))));
            });
          }}
        >
          <div className="flex items-center justify-end gap-2 px-4 py-3 text-white sm:px-6">
            {viewerAtt.mediaType === 'image' && zoom > 1 && (
              <button
                type="button"
                onClick={() => setZoom(1)}
                className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold hover:bg-white/20"
              >
                <RotateCcw className="h-3.5 w-3.5" /> {Math.round(zoom * 100)}%
              </button>
            )}
            {viewerAtt.downloadUrl && (
              <a href={viewerAtt.downloadUrl} download={viewerAtt.fileName}>
                <button
                  type="button"
                  aria-label="Download"
                  className="rounded-full bg-white/10 p-2 text-white hover:bg-white/20"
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
                'rounded-full p-2 text-white',
                showInfo ? 'bg-white/25' : 'bg-white/10 hover:bg-white/20'
              )}
            >
              <Info className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewerAtt(null)}
              aria-label="Close"
              className="rounded-full bg-white/10 p-2 text-white hover:bg-white/20"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {showInfo && (
            <div className="mx-auto mb-2 max-w-md rounded-2xl bg-white/10 px-4 py-2.5 text-center text-xs text-white/90 backdrop-blur-md">
              <p className="font-semibold">{viewerAtt.fileName}</p>
              <p className="mt-0.5 text-white/70">
                {viewerAtt.mediaType.replace('_', ' ')}
                {formatBytes(viewerAtt.fileSizeBytes)
                  ? ` • ${formatBytes(viewerAtt.fileSizeBytes)}`
                  : ''}
              </p>
            </div>
          )}

          <div className="flex flex-1 items-center justify-center overflow-auto p-4">
            {viewerAtt.mediaType === 'image' && (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={viewerAtt.viewUrl || viewerAtt.externalUrl || ''}
                alt={viewerAtt.fileName}
                onClick={() => setZoom((z) => (z > 1 ? 1 : 2))}
                style={{ transform: `scale(${zoom})` }}
                className={cn(
                  'max-h-full max-w-full rounded-xl object-contain transition-transform duration-150',
                  zoom > 1 ? 'cursor-zoom-out' : 'cursor-zoom-in'
                )}
              />
            )}
            {viewerAtt.mediaType === 'video' && (
              <video
                controls
                autoPlay
                src={viewerAtt.viewUrl || viewerAtt.externalUrl || ''}
                className="max-h-full max-w-full rounded-xl bg-black"
              />
            )}
            {viewerAtt.mediaType === 'pdf' && (
              <iframe
                src={viewerAtt.viewUrl || viewerAtt.externalUrl || ''}
                title={viewerAtt.fileName}
                className="h-full w-full rounded-xl bg-white"
              />
            )}
          </div>
        </div>
      )}
    </>
  );
}
