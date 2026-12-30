'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Calendar,
  ExternalLink,
  Filter,
  Phone,
  Search,
  User,
} from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { TableSkeleton } from '@/components/ui/skeleton';
import { CustomSelect } from '@/components/ui/custom-select';
import { cn } from '@/lib/utils';

interface StudentListRow {
  id: string;
  name: string;
  age: number | null;
  createdAt: string;
  parent: {
    id: string;
    name: string;
    phone: string;
    district: string | null;
    facebookProfile: string | null;
  };
  enrollments: Array<{
    id: string;
    courseName: string;
    batchName: string;
  }>;
}

interface CourseOpt {
  id: string;
  name: string;
}

export default function AdminStudentsPage() {
  const [students, setStudents] = useState<StudentListRow[]>([]);
  const [courses, setCourses] = useState<CourseOpt[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [courseId, setCourseId] = useState('');
  const [status, setStatus] = useState<'all' | 'enrolled' | 'unenrolled'>('all');
  const [minAge, setMinAge] = useState('');
  const [maxAge, setMaxAge] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const sp = new URLSearchParams();
      if (q.trim()) sp.set('q', q.trim());
      if (courseId) sp.set('courseId', courseId);
      if (status !== 'all') sp.set('status', status);
      if (minAge) sp.set('minAge', minAge);
      if (maxAge) sp.set('maxAge', maxAge);

      const res = await fetch(`/api/admin/students?${sp.toString()}`);
      if (res.ok) {
        const d = await res.json();
        setStudents(d.students ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [q, courseId, status, minAge, maxAge]);

  useEffect(() => {
    fetch('/api/courses?all=true')
      .then((r) => r.json())
      .then((d) => setCourses(d.courses ?? []));
  }, []);

  useEffect(() => {
    const id = setTimeout(() => void load(), 200);
    return () => clearTimeout(id);
  }, [load]);

  return (
    <div className="space-y-5">
      {/* Search & Filter Bar */}
      <div className="tp-surface-card rounded-3xl p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--tp-ink-muted)]" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search student, parent, phone, or district..."
              className="h-10 rounded-full border-transparent bg-[var(--tp-surface-subtle)] pl-10"
            />
          </div>
          <Button
            variant={showFilters ? 'default' : 'outline'}
            size="sm"
            className="rounded-full"
            onClick={() => setShowFilters((v) => !v)}
          >
            <Filter className="mr-1.5 h-3.5 w-3.5" /> Filters
          </Button>
          <span className="text-xs font-semibold tabular-nums text-[var(--tp-ink-muted)]">
            {students.length} students
          </span>
        </div>

        {showFilters && (
          <div className="flex flex-wrap items-center gap-3 border-t border-slate-200/70 pt-3 dark:border-slate-800/80">
            <CustomSelect
              size="sm"
              className="w-48"
              triggerClassName="rounded-full"
              value={courseId}
              onChange={setCourseId}
              placeholder="All Courses"
              options={[
                { value: '', label: 'All Courses' },
                ...courses.map((c) => ({ value: c.id, label: c.name })),
              ]}
            />

            <div className="flex items-center gap-1 rounded-full bg-[var(--tp-surface-subtle)] p-1">
              {(['all', 'enrolled', 'unenrolled'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStatus(s)}
                  className={cn(
                    'rounded-full px-3 py-1 text-xs font-semibold capitalize transition-colors',
                    status === s
                      ? 'bg-[var(--tp-cta)] text-white'
                      : 'text-[var(--tp-ink-muted)] hover:text-[var(--tp-ink)]'
                  )}
                >
                  {s}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <Input
                type="number"
                value={minAge}
                onChange={(e) => setMinAge(e.target.value)}
                placeholder="Min age"
                className="h-9 w-24 rounded-full bg-[var(--tp-surface-subtle)] text-xs"
              />
              <span className="text-xs text-[var(--tp-ink-muted)]">-</span>
              <Input
                type="number"
                value={maxAge}
                onChange={(e) => setMaxAge(e.target.value)}
                placeholder="Max age"
                className="h-9 w-24 rounded-full bg-[var(--tp-surface-subtle)] text-xs"
              />
            </div>
          </div>
        )}
      </div>

      {/* Directory Table */}
      <div className="tp-surface-card overflow-hidden rounded-3xl">
        {loading ? (
          <div className="p-5">
            <TableSkeleton rows={6} />
          </div>
        ) : students.length === 0 ? (
          <div className="p-12 text-center text-sm text-[var(--tp-ink-muted)]">
            No students match your filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200/70 bg-[var(--tp-surface-subtle)] text-left text-[11px] font-bold uppercase tracking-wider text-[var(--tp-ink-muted)] dark:border-slate-800/80">
                  <th className="px-5 py-3.5">Student</th>
                  <th className="px-5 py-3.5">Parent</th>
                  <th className="px-5 py-3.5">Enrollments</th>
                  <th className="px-5 py-3.5">Added</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/50 dark:divide-slate-800/60">
                {students.map((st) => (
                  <tr
                    key={st.id}
                    className="transition-colors hover:bg-[var(--tp-surface-subtle)]/60"
                  >
                    <td className="px-5 py-3.5">
                      <Link
                        href={`/admin/students/${st.id}`}
                        className="flex items-center gap-3 group"
                      >
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--tp-student-soft)] text-[var(--tp-student-accent)]">
                          <User className="h-4 w-4" />
                        </div>
                        <div>
                          <p className="font-bold text-[var(--tp-ink)] group-hover:text-[var(--tp-cta)]">
                            {st.name}
                          </p>
                          <p className="text-xs text-[var(--tp-ink-muted)]">
                            {st.age !== null ? `${st.age} yrs` : 'Age N/A'}
                            {st.parent.district ? ` • ${st.parent.district}` : ''}
                          </p>
                        </div>
                      </Link>
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-[var(--tp-ink)]">{st.parent.name}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <a
                          href={`tel:${st.parent.phone}`}
                          className="inline-flex items-center gap-1 rounded-full bg-emerald-500/12 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300"
                        >
                          <Phone className="h-3 w-3" /> {st.parent.phone}
                        </a>
                        {st.parent.facebookProfile && (
                          <a
                            href={st.parent.facebookProfile}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-full bg-sky-500/12 px-2 py-0.5 text-[11px] font-semibold text-sky-700 dark:text-sky-300"
                          >
                            <ExternalLink className="h-3 w-3" /> Facebook
                          </a>
                        )}
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      {st.enrollments.length === 0 ? (
                        <span className="text-xs italic text-[var(--tp-ink-muted)]">
                          No active enrollments
                        </span>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {st.enrollments.map((e) => (
                            <Badge key={e.id} variant="course" className="text-[11px]">
                              {e.courseName} ({e.batchName})
                            </Badge>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-[var(--tp-ink-muted)] whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5" />
                        {new Date(st.createdAt).toLocaleDateString()}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
