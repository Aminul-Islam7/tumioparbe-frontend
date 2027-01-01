'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Download, Info, RotateCcw, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface ViewerAttachment {
  id: string;
  mediaType: string;
  fileName: string;
  fileSizeBytes: number | null;
  externalUrl: string | null;
  viewUrl?: string | null;
  downloadUrl?: string | null;
}

function formatBytes(bytes: number | null): string | null {
  if (!bytes || bytes <= 0) return null;
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const MIN_SCALE = 1;
const MAX_SCALE = 16;

export function MediaFullscreenViewer({
  attachment,
  onClose,
}: {
  attachment: ViewerAttachment;
  onClose: () => void;
}) {
  const url = attachment.viewUrl || attachment.externalUrl || '';
  const isImage = attachment.mediaType === 'image';

  const containerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [showInfo, setShowInfo] = useState(false);

  // Track active pointers for drag & pinch zoom
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStartRef = useRef<{ dist: number; scale: number; midX: number; midY: number; ox: number; oy: number } | null>(null);
  const dragRef = useRef<{ startX: number; startY: number; ox: number; oy: number } | null>(null);

  const scaleRef = useRef(scale);
  const offsetRef = useRef(offset);
  scaleRef.current = scale;
  offsetRef.current = offset;

  const zoomAtPoint = (clientX: number, clientY: number, targetScale: number) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;

    const prevScale = scaleRef.current;
    const nextScale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, targetScale));
    if (nextScale === prevScale) return;

    const ratio = nextScale / prevScale;
    const prevOff = offsetRef.current;
    const px = clientX - cx;
    const py = clientY - cy;

    const nextX = px - (px - prevOff.x) * ratio;
    const nextY = py - (py - prevOff.y) * ratio;

    setScale(nextScale);
    setOffset(nextScale === 1 ? { x: 0, y: 0 } : { x: nextX, y: nextY });
  };

  useEffect(() => {
    if (!isImage) return;
    const el = containerRef.current;
    if (!el) return;

    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.25 : 0.8;
      zoomAtPoint(e.clientX, e.clientY, scaleRef.current * factor);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };

    el.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKeyDown);
    return () => {
      el.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isImage, onClose]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isImage) return;
    (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 1) {
      dragRef.current = {
        startX: e.clientX,
        startY: e.clientY,
        ox: offsetRef.current.x,
        oy: offsetRef.current.y,
      };
      pinchStartRef.current = null;
    } else if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      pinchStartRef.current = {
        dist: Math.max(1, dist),
        scale: scaleRef.current,
        midX: (pts[0].x + pts[1].x) / 2,
        midY: (pts[0].y + pts[1].y) / 2,
        ox: offsetRef.current.x,
        oy: offsetRef.current.y,
      };
      dragRef.current = null;
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isImage || !pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 2 && pinchStartRef.current) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const midX = (pts[0].x + pts[1].x) / 2;
      const midY = (pts[0].y + pts[1].y) / 2;
      const ps = pinchStartRef.current;

      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;

      const nextScale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, ps.scale * (dist / ps.dist)));
      const ratio = nextScale / ps.scale;
      const px = ps.midX - cx;
      const py = ps.midY - cy;

      setScale(nextScale);
      setOffset({
        x: px - (px - ps.ox) * ratio + (midX - ps.midX),
        y: py - (py - ps.oy) * ratio + (midY - ps.midY),
      });
    } else if (pointersRef.current.size === 1 && dragRef.current) {
      const dx = e.clientX - dragRef.current.startX;
      const dy = e.clientY - dragRef.current.startY;
      setOffset({
        x: dragRef.current.ox + dx,
        y: dragRef.current.oy + dy,
      });
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) pinchStartRef.current = null;
    if (pointersRef.current.size === 0) dragRef.current = null;
  };

  const handleDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isImage) return;
    if (scaleRef.current > 1) {
      setScale(1);
      setOffset({ x: 0, y: 0 });
    } else {
      zoomAtPoint(e.clientX, e.clientY, 2.5);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-slate-950/95 backdrop-blur-md">
      {/* Top Toolbar */}
      <div className="flex items-center justify-end gap-2 px-4 py-3 text-white sm:px-6">
        {isImage && (scale !== 1 || offset.x !== 0 || offset.y !== 0) && (
          <button
            type="button"
            onClick={() => {
              setScale(1);
              setOffset({ x: 0, y: 0 });
            }}
            className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold hover:bg-white/20"
          >
            <RotateCcw className="h-3.5 w-3.5" /> {Math.round(scale * 100)}%
          </button>
        )}
        {attachment.downloadUrl && (
          <a href={attachment.downloadUrl} download={attachment.fileName}>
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
          onClick={onClose}
          aria-label="Close"
          className="rounded-full bg-white/10 p-2 text-white hover:bg-white/20"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {showInfo && (
        <div className="mx-auto mb-2 max-w-md rounded-2xl bg-white/10 px-4 py-2.5 text-center text-xs text-white/90 backdrop-blur-md">
          <p className="font-semibold">{attachment.fileName}</p>
          <p className="mt-0.5 text-white/70">
            {attachment.mediaType.replace('_', ' ')}
            {formatBytes(attachment.fileSizeBytes)
              ? ` • ${formatBytes(attachment.fileSizeBytes)}`
              : ''}
          </p>
        </div>
      )}

      {/* Viewport */}
      <div
        ref={containerRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onDoubleClick={handleDoubleClick}
        className={cn(
          'flex flex-1 select-none items-center justify-center overflow-hidden p-4',
          isImage && 'touch-none cursor-grab active:cursor-grabbing'
        )}
      >
        {isImage && (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={url}
            alt={attachment.fileName}
            draggable={false}
            style={{
              transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale})`,
              transformOrigin: 'center center',
            }}
            className="max-h-full max-w-full rounded-xl object-contain will-change-transform"
          />
        )}
        {attachment.mediaType === 'video' && (
          <video controls autoPlay src={url} className="max-h-full max-w-full rounded-xl bg-black" />
        )}
        {attachment.mediaType === 'pdf' && (
          <iframe src={url} title={attachment.fileName} className="h-full w-full rounded-xl bg-white" />
        )}
      </div>
    </div>
  );
}
