'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  File as FileIcon,
  FileAudio,
  FileImage,
  FileText,
  FileVideo,
  FolderOpen,
  Search,
} from 'lucide-react';
import { useI18n } from '@/i18n/provider';
import { RelativeTime } from '@/components/shared/relative-time';
import { Badge } from '@/components/ui/badge';
import { CustomSelect } from '@/components/ui/custom-select';
import { Input } from '@/components/ui/input';
import { CardSkeleton } from '@/components/ui/skeleton';

interface ResourceAttachment {
  id: string;
  mediaType: string;
  fileName: string;
  fileSizeBytes: number | null;
  externalUrl: string | null;
  allowDownload: boolean;
}

interface DashboardResource {
  id: string;
  courseId: string;
  courseName: string;
  courseNameBn: string | null;
  title: string;
  description: string | null;
  allowDownload: boolean;
  publishedAt: string;
  attachments: ResourceAttachment[];
}

function getIcon(mediaType: string) {
  if (mediaType === 'audio') return FileAudio;
  if (mediaType === 'video') return FileVideo;
  if (mediaType === 'image') return FileImage;
  if (mediaType === 'pdf') return FileText;
  return FileIcon;
}

export default function DashboardResourcesPage() {
  const { locale } = useI18n();
  const [resources, setResources] = useState<DashboardResource[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [courseFilter, setCourseFilter] = useState('all');

  useEffect(() => {
    fetch('/api/dashboard/resources')
      .then((r) => (r.ok ? r.json() : { resources: [] }))
      .then((d) => setResources(d.resources ?? []))
      .finally(() => setLoading(false));
  }, []);

  const courseOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const r of resources) {
      map.set(r.courseId, locale === 'bn' && r.courseNameBn ? r.courseNameBn : r.courseName);
    }
    return [
      { value: 'all', label: locale === 'bn' ? 'সব কোর্স' : 'All Courses' },
      ...Array.from(map.entries()).map(([id, name]) => ({ value: id, label: name })),
    ];
  }, [resources, locale]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return resources.filter((r) => {
      if (courseFilter !== 'all' && r.courseId !== courseFilter) return false;
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        r.courseName.toLowerCase().includes(q) ||
        (r.description && r.description.toLowerCase().includes(q)) ||
        r.attachments.some((a) => a.fileName.toLowerCase().includes(q))
      );
    });
  }, [resources, query, courseFilter]);

  if (loading) {
    return (
      <div className="space-y-4">
        <CardSkeleton />
        <CardSkeleton />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Filter Bar */}
      <div className="tp-surface-card flex flex-wrap items-center gap-3 rounded-3xl p-4">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--tp-ink-muted)]" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              locale === 'bn' ? 'রিসোর্স বা কোর্স খুঁজুন...' : 'Search resources or courses...'
            }
            className="h-10 rounded-full border-transparent bg-[var(--tp-surface-subtle)] pl-10"
          />
        </div>
        <CustomSelect
          size="sm"
          className="w-52"
          triggerClassName="h-10 rounded-full"
          value={courseFilter}
          onChange={setCourseFilter}
          options={courseOptions}
        />
      </div>

      {filtered.length === 0 ? (
        <div className="tp-surface-card rounded-3xl p-12 text-center">
          <FolderOpen className="mx-auto mb-3 h-10 w-10 text-[var(--tp-ink-muted)]/60" />
          <p className="text-sm font-semibold text-[var(--tp-ink)]">
            {locale === 'bn' ? 'কোনো রিসোর্স পাওয়া যায়নি' : 'No resources available yet'}
          </p>
          <p className="mt-1 text-xs text-[var(--tp-ink-muted)]">
            {locale === 'bn'
              ? 'আপনার কোর্স বা ব্যাচে কোনো নোট, অডিও বা ফাইল শেয়ার হলে এখানে দেখতে পাবেন।'
              : 'Notes, audio, PDFs, and links shared with your courses or batches will appear here.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filtered.map((r) => (
            <Link
              key={r.id}
              href={`/resources/${r.id}`}
              className="tp-surface-card group flex flex-col gap-3 rounded-3xl p-5 transition-shadow hover:shadow-md"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="course">
                      {locale === 'bn' && r.courseNameBn ? r.courseNameBn : r.courseName}
                    </Badge>
                    <RelativeTime
                      date={r.publishedAt}
                      className="text-[11px] text-[var(--tp-ink-muted)]"
                    />
                  </div>
                  <h3 className="mt-2 text-base font-extrabold text-[var(--tp-ink)] group-hover:text-[var(--tp-resource-accent)]">
                    {r.title}
                  </h3>
                  {r.description && (
                    <p className="mt-1 line-clamp-2 text-xs text-[var(--tp-ink-muted)]">
                      {r.description}
                    </p>
                  )}
                </div>
              </div>

              {r.attachments.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {r.attachments.map((att) => {
                    const Icon = getIcon(att.mediaType);
                    return (
                      <span
                        key={att.id}
                        className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-[var(--tp-surface-subtle)] px-2.5 py-1 text-[11px] font-medium text-[var(--tp-ink)]"
                      >
                        <Icon className="h-3.5 w-3.5 shrink-0 text-[var(--tp-resource-accent)]" />
                        <span className="truncate">{att.fileName}</span>
                      </span>
                    );
                  })}
                </div>
              )}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
