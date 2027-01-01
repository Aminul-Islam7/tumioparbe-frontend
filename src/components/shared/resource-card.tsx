'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ExternalLink,
  File as FileIcon,
  FileAudio,
  FileImage,
  FileText,
  FileVideo,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { FileActionsMenu } from '@/components/shared/file-actions-menu';
import { MediaFullscreenViewer } from '@/components/shared/image-zoom-viewer';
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
  enrollmentScopeMode?: 'dynamic_all' | 'snapshot_current' | string;
  missingNewcomerCount?: number;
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
  isStaff = false,
  showCourseBadge = true,
  onChanged,
  actions,
}: {
  resource: ResourceCardItem;
  locale?: string;
  isStaff?: boolean;
  showCourseBadge?: boolean;
  onChanged?: () => void;
  actions?: React.ReactNode;
}) {
  const [viewerAtt, setViewerAtt] = useState<ResourceCardAttachment | null>(null);
  const [deleteAttTarget, setDeleteAttTarget] = useState<ResourceCardAttachment | null>(null);
  const [deletingAtt, setDeletingAtt] = useState(false);

  const isSingle = resource.attachments.length === 1;
  const singleAtt = isSingle ? resource.attachments[0] : null;
  const HeaderIcon = singleAtt ? getFormatIcon(singleAtt.mediaType) : null;
  const courseLabel =
    locale === 'bn' && resource.courseNameBn ? resource.courseNameBn : resource.courseName;
  const batchLabel =
    resource.batchNames && resource.batchNames.length > 0
      ? resource.batchNames.join(', ')
      : null;

  const handleToggleAllowDownload = async (att: ResourceCardAttachment, next: boolean) => {
    await fetch(`/api/resources/${resource.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ attachmentUpdates: [{ id: att.id, allowDownload: next }] }),
    });
    onChanged?.();
  };

  const handleConfirmDeleteAtt = async () => {
    if (!deleteAttTarget) return;
    setDeletingAtt(true);
    try {
      const res = await fetch(`/api/resources/${resource.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ removeAttachmentIds: [deleteAttTarget.id] }),
      });
      if (res.ok) {
        setDeleteAttTarget(null);
        onChanged?.();
      }
    } finally {
      setDeletingAtt(false);
    }
  };

  return (
    <>
      <div className="tp-surface-card flex flex-col overflow-hidden rounded-3xl">
        {/* Header Metadata */}
        <div className="flex items-start justify-between gap-3 px-5 pt-4 pb-3">
          <div className="min-w-0 flex-1 space-y-1">
            {(showCourseBadge && (courseLabel || batchLabel)) && (
              <div className="flex flex-wrap items-center gap-1.5">
                {courseLabel && <Badge variant="course">{courseLabel}</Badge>}
                {batchLabel && <Badge variant="secondary">{batchLabel}</Badge>}
              </div>
            )}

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

        {/* File Previews Body */}
        {resource.attachments.length > 0 && (
          <div className={cn(isSingle ? 'px-0 pb-0' : 'grid grid-cols-2 gap-2 px-4 pb-4')}>
            {resource.attachments.map((att) => {
              const url = att.viewUrl || att.externalUrl;

              if (att.mediaType === 'image' && url) {
                return (
                  <div
                    key={att.id}
                    className={cn(
                      'group relative overflow-hidden bg-slate-900/10',
                      isSingle ? 'h-[300px]' : 'aspect-video rounded-2xl'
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
                      onClick={() => setViewerAtt(att)}
                      className="relative z-10 flex h-full w-full cursor-pointer items-center justify-center"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={url}
                        alt={att.fileName}
                        className="max-h-full max-w-full object-contain transition-transform duration-200 group-hover:scale-[1.015]"
                      />
                    </button>
                    <div className="absolute right-2.5 top-2.5 z-20">
                      <FileActionsMenu
                        isStaff={isStaff}
                        fileName={att.fileName}
                        downloadUrl={att.downloadUrl}
                        allowDownload={att.allowDownload}
                        onToggleAllowDownload={(v) => void handleToggleAllowDownload(att, v)}
                        onDelete={() => setDeleteAttTarget(att)}
                      />
                    </div>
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
                    <FileActionsMenu
                      isStaff={isStaff}
                      fileName={att.fileName}
                      downloadUrl={att.downloadUrl}
                      allowDownload={att.allowDownload}
                      onToggleAllowDownload={(v) => void handleToggleAllowDownload(att, v)}
                      onDelete={() => setDeleteAttTarget(att)}
                    />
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
                    <div className="absolute right-2.5 top-2.5 z-20">
                      <FileActionsMenu
                        isStaff={isStaff}
                        fileName={att.fileName}
                        downloadUrl={att.downloadUrl}
                        allowDownload={att.allowDownload}
                        onToggleAllowDownload={(v) => void handleToggleAllowDownload(att, v)}
                        onDelete={() => setDeleteAttTarget(att)}
                      />
                    </div>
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
                    <div className="absolute right-2.5 top-2.5 z-20">
                      <FileActionsMenu
                        isStaff={isStaff}
                        fileName={att.fileName}
                        downloadUrl={att.downloadUrl}
                        allowDownload={att.allowDownload}
                        onToggleAllowDownload={(v) => void handleToggleAllowDownload(att, v)}
                        onDelete={() => setDeleteAttTarget(att)}
                      />
                    </div>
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

      {viewerAtt && (viewerAtt.viewUrl || viewerAtt.externalUrl) && (
        <MediaFullscreenViewer
          attachment={viewerAtt}
          onClose={() => setViewerAtt(null)}
        />
      )}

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
        onConfirm={handleConfirmDeleteAtt}
      />
    </>
  );
}
