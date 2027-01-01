'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Check, Download, MoreVertical, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';

export function FileActionsMenu({
  isStaff,
  fileName,
  downloadUrl,
  allowDownload,
  onToggleAllowDownload,
  onDelete,
  className,
}: {
  isStaff: boolean;
  fileName: string;
  downloadUrl?: string | null;
  allowDownload: boolean;
  onToggleAllowDownload?: (next: boolean) => void;
  onDelete?: () => void;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [open]);

  if (!isStaff) {
    if (!downloadUrl) return null;
    return (
      <a
        href={downloadUrl}
        download={fileName}
        aria-label="Download"
        onClick={(e) => e.stopPropagation()}
        className={cn(
          'inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-md transition-colors hover:bg-black/75',
          className
        )}
      >
        <Download className="h-4 w-4" />
      </a>
    );
  }

  return (
    <div ref={ref} className={cn('relative', className)} onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        aria-label="File options"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-md transition-colors hover:bg-black/75"
      >
        <MoreVertical className="h-4 w-4" />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-10 z-30 w-56 overflow-hidden rounded-2xl border border-white/60 bg-white/80 p-1.5 shadow-[0_12px_36px_rgba(15,23,42,0.18)] backdrop-blur-xl dark:border-slate-700/60 dark:bg-slate-900/80"
        >
          {downloadUrl && (
            <a
              href={downloadUrl}
              download={fileName}
              onClick={() => setOpen(false)}
              role="menuitem"
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[var(--tp-ink)] hover:bg-[var(--tp-surface-subtle)]"
            >
              <Download className="h-4 w-4 shrink-0 text-[var(--tp-ink-muted)]" />
              <span>Download</span>
            </a>
          )}
          {onToggleAllowDownload && (
            <button
              type="button"
              role="menuitemcheckbox"
              aria-checked={allowDownload}
              onClick={() => {
                setOpen(false);
                onToggleAllowDownload(!allowDownload);
              }}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-[var(--tp-ink)] hover:bg-[var(--tp-surface-subtle)]"
            >
              <span className="flex h-4 w-4 shrink-0 items-center justify-center">
                {allowDownload && <Check className="h-4 w-4 text-emerald-600" />}
              </span>
              <span>Allow students to download</span>
            </button>
          )}
          {onDelete && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onDelete();
              }}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-red-600 hover:bg-red-500/10 dark:text-red-400"
            >
              <Trash2 className="h-4 w-4 shrink-0" />
              <span>Delete</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
