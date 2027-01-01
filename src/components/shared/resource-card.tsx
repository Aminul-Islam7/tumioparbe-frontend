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
  Maximize2,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { RelativeTime } from '@/components/shared/relative-time';
import { MediaFullscreenViewer } from '@/components/shared/image-zoom-viewer';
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

      {/* Same-tab Full-Size Preview Viewer (Ctrl+Scroll, pinch zoom, drag pan, info toggle) */}
      {viewerAtt && (viewerAtt.viewUrl || viewerAtt.externalUrl) && (
        <MediaFullscreenViewer
          attachment={viewerAtt}
          onClose={() => setViewerAtt(null)}
        />
      )}
    </>
  );
}
