'use client';

import React, { useState } from 'react';
import { cn } from '@/lib/utils';

export function formatRelativeTime(iso: string | Date): string {
  const date = typeof iso === 'string' ? new Date(iso) : iso;
  const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));

  if (diffSec < 60) return 'Just now';
  const min = Math.floor(diffSec / 60);
  if (min < 60) return `${min} ${min === 1 ? 'min' : 'mins'} ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr} ${hr === 1 ? 'hr' : 'hrs'} ago`;
  const day = Math.floor(hr / 24);
  if (day < 7) return `${day} ${day === 1 ? 'day' : 'days'} ago`;
  const week = Math.floor(day / 7);
  if (day < 30) return `${week} ${week === 1 ? 'week' : 'weeks'} ago`;
  const month = Math.floor(day / 30);
  if (month < 12) return `${month} ${month === 1 ? 'month' : 'months'} ago`;
  const year = Math.floor(day / 365);
  return `${year} ${year === 1 ? 'year' : 'years'} ago`;
}

export function formatFullDateTime(iso: string | Date): string {
  const date = typeof iso === 'string' ? new Date(iso) : iso;
  return date.toLocaleString('en-US', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function RelativeTime({
  date,
  className,
}: {
  date: string | Date;
  className?: string;
}) {
  const [showFull, setShowFull] = useState(false);
  const full = formatFullDateTime(date);
  const rel = formatRelativeTime(date);

  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setShowFull((v) => !v);
      }}
      title={full}
      className={cn(
        'cursor-pointer border-0 bg-transparent p-0 text-left text-xs text-[var(--tp-ink-muted)] hover:text-[var(--tp-ink)]',
        className
      )}
    >
      {showFull ? full : rel}
    </button>
  );
}
