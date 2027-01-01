'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { FolderOpen, Search } from 'lucide-react';
import { useI18n } from '@/i18n/provider';
import { ResourceCard, type ResourceCardItem } from '@/components/shared/resource-card';
import { CustomSelect } from '@/components/ui/custom-select';
import { Input } from '@/components/ui/input';
import { CardSkeleton } from '@/components/ui/skeleton';

export default function DashboardResourcesPage() {
  const { locale } = useI18n();
  const [resources, setResources] = useState<ResourceCardItem[]>([]);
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
      map.set(
        r.courseId,
        locale === 'bn' && r.courseNameBn ? r.courseNameBn : r.courseName || 'Course'
      );
    }
    return [
      { value: 'all', label: locale === 'bn' ? 'সব কোর্স' : 'All Courses' },
      ...Array.from(map.entries()).map(([id, name]) => ({ value: id, label: name })),
    ];
  }, [resources, locale]);

  const showCourseBadge = useMemo(() => {
    const distinctCourses = new Set(resources.map((r) => r.courseId));
    if (distinctCourses.size > 1) return true;
    const distinctCourseBatches = new Set(
      resources.flatMap((r) =>
        r.batchNames && r.batchNames.length > 0
          ? r.batchNames.map((b) => `${r.courseId}::${b}`)
          : [r.courseId]
      )
    );
    return distinctCourseBatches.size > 1;
  }, [resources]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return resources.filter((r) => {
      if (courseFilter !== 'all' && r.courseId !== courseFilter) return false;
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        (r.courseName && r.courseName.toLowerCase().includes(q)) ||
        (r.authorName && r.authorName.toLowerCase().includes(q)) ||
        (r.batchNames && r.batchNames.some((b) => b.toLowerCase().includes(q))) ||
        (r.description && r.description.toLowerCase().includes(q))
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
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {filtered.map((r) => (
            <ResourceCard
              key={r.id}
              resource={r}
              locale={locale}
              showCourseBadge={showCourseBadge}
            />
          ))}
        </div>
      )}
    </div>
  );
}
