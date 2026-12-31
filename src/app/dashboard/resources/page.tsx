'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Download,
  ExternalLink,
  File as FileIcon,
  FileAudio,
  FileImage,
  FileText,
  FileVideo,
  FolderOpen,
  Search,
} from 'lucide-react';
import { useI18n } from '@/i18n/provider';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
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
            <div
              key={r.id}
              className="tp-surface-card flex flex-col gap-3 rounded-3xl p-5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="course">
                      {locale === 'bn' && r.courseNameBn ? r.courseNameBn : r.courseName}
                    </Badge>
                    <span className="text-[11px] text-[var(--tp-ink-muted)]">
                      {new Date(r.publishedAt).toLocaleDateString()}
                    </span>
                  </div>
                  <h3 className="mt-2 text-base font-extrabold text-[var(--tp-ink)]">
                    {r.title}
                  </h3>
                  {r.description && (
                    <p className="mt-1 text-xs text-[var(--tp-ink-muted)]">{r.description}</p>
                  )}
                </div>
              </div>

              {r.attachments.length > 0 && (
                <div className="space-y-2 pt-1">
                  {r.attachments.map((att) => {
                    const Icon = getIcon(att.mediaType);
                    const href = att.externalUrl || `/api/resources/${r.id}/stream/${att.id}`;
                    return (
                      <div
                        key={att.id}
                        className="flex items-center justify-between gap-2 rounded-2xl bg-[var(--tp-surface-subtle)] px-3.5 py-2.5 text-xs"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <Icon className="h-4 w-4 shrink-0 text-[var(--tp-resource-accent)]" />
                          <span className="truncate font-semibold text-[var(--tp-ink)]">
                            {att.fileName}
                          </span>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <a href={href} target="_blank" rel="noopener noreferrer">
                            <Button size="sm" variant="ghost" className="h-7 rounded-full px-2.5 text-xs">
                              <ExternalLink className="mr-1 h-3.5 w-3.5" />
                              Open
                            </Button>
                          </a>
                          {att.allowDownload && !att.externalUrl && (
                            <a href={`${href}?download=1`} download={att.fileName}>
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 rounded-full px-2.5 text-xs"
                              >
                                <Download className="mr-1 h-3.5 w-3.5" />
                                Save
                              </Button>
                            </a>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
