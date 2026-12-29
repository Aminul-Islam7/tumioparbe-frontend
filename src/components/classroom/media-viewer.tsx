'use client';

import React from 'react';
import { Download, ExternalLink, FileText } from 'lucide-react';
import { InteractiveAudioPlayer } from './interactive-audio-player';
import { Button } from '@/components/ui/button';

export interface ClassroomAttachment {
  id: string;
  mediaType: 'audio' | 'video' | 'image' | 'pdf' | 'file' | 'external_link';
  fileName: string;
  mimeType?: string | null;
  viewUrl: string | null;
  downloadUrl?: string | null;
}

function toYouTubeEmbedUrl(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.hostname.includes('youtu.be')) {
      const id = u.pathname.replace('/', '');
      return id ? `https://www.youtube.com/embed/${id}?rel=0` : null;
    }
    if (u.hostname.includes('youtube.com')) {
      const v = u.searchParams.get('v');
      if (v) return `https://www.youtube.com/embed/${v}?rel=0`;
      if (u.pathname.startsWith('/embed/')) return url;
    }
  } catch {
    return null;
  }
  return null;
}

function toDriveEmbedUrl(url: string): string | null {
  const match = url.match(/drive\.google\.com\/file\/d\/([^/]+)/);
  if (match?.[1]) {
    return `https://drive.google.com/file/d/${match[1]}/preview`;
  }
  return null;
}

export function MediaViewer({
  attachment,
  allowDownload,
}: {
  attachment: ClassroomAttachment;
  allowDownload: boolean;
}) {
  if (!attachment.viewUrl) {
    return (
      <div className="rounded-xl border border-border bg-muted/40 p-3 text-xs text-muted-foreground">
        {attachment.fileName} (unavailable)
      </div>
    );
  }

  if (attachment.mediaType === 'audio') {
    return (
      <InteractiveAudioPlayer
        src={attachment.viewUrl}
        title={attachment.fileName}
        allowDownload={allowDownload}
        downloadUrl={attachment.downloadUrl}
      />
    );
  }

  if (attachment.mediaType === 'video') {
    const ytEmbed = toYouTubeEmbedUrl(attachment.viewUrl);
    const driveEmbed = toDriveEmbedUrl(attachment.viewUrl);
    if (ytEmbed || driveEmbed) {
      return (
        <div className="overflow-hidden rounded-2xl border border-border bg-black">
          <div className="aspect-video w-full">
            <iframe
              src={ytEmbed || driveEmbed || ''}
              title={attachment.fileName}
              className="h-full w-full"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
        </div>
      );
    }
    return (
      <div
        className="overflow-hidden rounded-2xl border border-border bg-black"
        onContextMenu={(e) => {
          if (!allowDownload) e.preventDefault();
        }}
      >
        <video
          src={attachment.viewUrl}
          controls
          controlsList={allowDownload ? undefined : 'nodownload'}
          className="aspect-video w-full"
        />
      </div>
    );
  }

  if (attachment.mediaType === 'image') {
    return (
      <div
        className="space-y-2"
        onContextMenu={(e) => {
          if (!allowDownload) e.preventDefault();
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={attachment.viewUrl}
          alt={attachment.fileName}
          className="max-h-96 w-full rounded-2xl border border-border object-contain bg-muted/20"
        />
        {allowDownload && attachment.downloadUrl && (
          <a href={attachment.downloadUrl} download>
            <Button variant="outline" size="sm">
              <Download className="mr-1.5 h-3.5 w-3.5" /> Download Image
            </Button>
          </a>
        )}
      </div>
    );
  }

  if (attachment.mediaType === 'pdf') {
    return (
      <div className="space-y-2">
        <div className="h-[460px] w-full overflow-hidden rounded-2xl border border-border">
          <iframe
            src={`${attachment.viewUrl}#toolbar=${allowDownload ? '1' : '0'}`}
            title={attachment.fileName}
            className="h-full w-full"
          />
        </div>
        {allowDownload && attachment.downloadUrl && (
          <a href={attachment.downloadUrl} download>
            <Button variant="outline" size="sm">
              <Download className="mr-1.5 h-3.5 w-3.5" /> Download PDF
            </Button>
          </a>
        )}
      </div>
    );
  }

  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-muted/30 px-3.5 py-2.5">
      <div className="flex items-center gap-2 min-w-0">
        <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
        <span className="truncate text-sm font-medium">{attachment.fileName}</span>
      </div>
      <a
        href={allowDownload && attachment.downloadUrl ? attachment.downloadUrl : attachment.viewUrl}
        target="_blank"
        rel="noopener noreferrer"
      >
        <Button variant="outline" size="sm">
          <ExternalLink className="mr-1.5 h-3.5 w-3.5" /> Open
        </Button>
      </a>
    </div>
  );
}
