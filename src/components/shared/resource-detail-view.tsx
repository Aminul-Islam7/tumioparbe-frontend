'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Download,
  ExternalLink,
  File as FileIcon,
  FileAudio,
  FileImage,
  FileText,
  FileVideo,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { CardSkeleton } from '@/components/ui/skeleton';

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

export function ResourceDetailView({
  resourceId,
  backHref,
}: {
  resourceId: string;
  backHref: string;
}) {
  const [resource, setResource] = useState<ResourceDetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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

  if (loading) return <CardSkeleton />;

  if (error || !resource) {
    return (
      <div className="tp-surface-card rounded-3xl p-8 text-center space-y-4">
        <p className="text-sm font-semibold text-red-600">{error || 'Resource not found.'}</p>
        <Link href={backHref}>
          <Button variant="outline" className="rounded-full">
            <ArrowLeft className="mr-1.5 h-4 w-4" /> Back to Resources
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Link
        href={backHref}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--tp-ink-muted)] hover:text-[var(--tp-ink)]"
      >
        <ArrowLeft className="h-4 w-4" /> Back to Resources
      </Link>

      <div className="tp-surface-card rounded-3xl p-6 space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="course">{resource.courseName}</Badge>
          <Badge
            variant={
              resource.enrollmentScopeMode === 'snapshot_current' ? 'warning' : 'success'
            }
          >
            {resource.enrollmentScopeMode === 'snapshot_current'
              ? 'Current students'
              : 'Current & future'}
          </Badge>
        </div>

        <div>
          <h2 className="text-2xl font-extrabold text-[var(--tp-ink)]">{resource.title}</h2>
          <p className="mt-1 text-xs text-[var(--tp-ink-muted)]">
            {resource.authorName ? `${resource.authorName} • ` : ''}
            {new Date(resource.publishedAt).toLocaleString('en-US', {
              timeZone: 'Asia/Dhaka',
              year: 'numeric',
              month: 'short',
              day: 'numeric',
              hour: 'numeric',
              minute: '2-digit',
            })}
          </p>
        </div>

        {resource.description && (
          <p className="whitespace-pre-wrap text-sm text-[var(--tp-ink-muted)]">
            {resource.description}
          </p>
        )}
      </div>

      <div className="space-y-4">
        {resource.attachments.map((att) => {
          const Icon = getIcon(att.mediaType);
          const url = att.viewUrl || att.externalUrl;
          return (
            <div key={att.id} className="tp-surface-card rounded-3xl p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--tp-resource-soft)] text-[var(--tp-resource-accent)]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-[var(--tp-ink)]">
                      {att.fileName}
                    </p>
                    <Badge variant="secondary" className="mt-1">
                      {att.mediaType.replace('_', ' ')}
                    </Badge>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {url && (
                    <a href={url} target="_blank" rel="noopener noreferrer">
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

              {att.mediaType === 'image' && url && (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={url}
                  alt={att.fileName}
                  className="max-h-[480px] w-auto rounded-2xl object-contain"
                />
              )}
              {att.mediaType === 'audio' && url && (
                <audio controls src={url} className="w-full" />
              )}
              {att.mediaType === 'video' && url && (
                <video controls src={url} className="max-h-[480px] w-full rounded-2xl bg-black" />
              )}
              {att.mediaType === 'pdf' && url && (
                <iframe
                  src={url}
                  title={att.fileName}
                  className="h-[520px] w-full rounded-2xl border border-slate-200 dark:border-slate-700"
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
