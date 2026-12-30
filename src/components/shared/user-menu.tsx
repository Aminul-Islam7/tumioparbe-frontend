'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  BookOpen,
  ChevronDown,
  CreditCard,
  Crown,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  ShieldCheck,
  UserCircle,
  Users,
} from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';
import { useI18n } from '@/i18n/provider';
import { cn } from '@/lib/utils';

interface UserMenuProps {
  profileHref?: string;
  accentTheme?: 'parent' | 'teacher' | 'admin';
  className?: string;
}

export function UserMenu({
  profileHref = '/dashboard/account',
  accentTheme = 'parent',
  className,
}: UserMenuProps) {
  const { user, logout } = useAuth();
  const { locale, t } = useI18n();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  if (!user) return null;

  const firstName = user.name.trim().split(/\s+/)[0] || user.name;
  const secondaryText = user.contactEmail || user.phone;

  const handleLogout = async () => {
    setOpen(false);
    await logout();
    router.push('/');
    router.refresh();
  };

  const avatarTone =
    accentTheme === 'teacher'
      ? 'bg-[var(--tp-course-soft)] text-[var(--tp-course-accent)]'
      : 'bg-[var(--tp-cta-soft)] text-[var(--tp-cta)]';

  const itemClass =
    'flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-[var(--tp-ink)] transition-colors hover:bg-[var(--tp-surface-subtle)]';

  return (
    <div ref={containerRef} className={cn('relative', className)}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="flex items-center gap-2 rounded-full bg-[var(--tp-surface-subtle)] py-1 pl-1 pr-3 transition-opacity hover:opacity-90"
      >
        <span
          className={cn(
            'flex h-7 w-7 shrink-0 items-center justify-center rounded-full',
            avatarTone
          )}
        >
          <UserCircle className="h-4 w-4" />
        </span>
        <span className="max-w-[120px] truncate text-xs font-semibold text-[var(--tp-ink)]">
          {firstName}
        </span>
        <ChevronDown
          className={cn(
            'h-3.5 w-3.5 shrink-0 text-[var(--tp-ink-muted)] transition-transform duration-150',
            open && 'rotate-180'
          )}
        />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full z-50 mt-2 w-64 origin-top-right overflow-hidden rounded-2xl bg-white/90 shadow-[0_12px_40px_rgba(15,23,42,0.14)] backdrop-blur-xl dark:bg-slate-900/90 dark:shadow-[0_16px_48px_rgba(0,0,0,0.55)]"
        >
          {/* Header */}
          <div className="flex items-center gap-3 px-4 py-3.5">
            <span
              className={cn(
                'flex h-10 w-10 shrink-0 items-center justify-center rounded-full',
                avatarTone
              )}
            >
              <UserCircle className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-[var(--tp-ink)]">{user.name}</p>
              <p className="truncate text-xs text-[var(--tp-ink-muted)]">{secondaryText}</p>
            </div>
          </div>

          <div className="border-t border-slate-200/70 dark:border-slate-800/80" />

          {/* Links */}
          <div className="space-y-0.5 p-2">
            <Link href="/dashboard" onClick={() => setOpen(false)} className={itemClass} role="menuitem">
              <LayoutDashboard className="h-4 w-4 shrink-0 text-[var(--tp-ink-muted)]" />
              <span>{t.nav.dashboard}</span>
            </Link>
            <Link
              href="/dashboard/courses"
              onClick={() => setOpen(false)}
              className={itemClass}
              role="menuitem"
            >
              <BookOpen className="h-4 w-4 shrink-0 text-[var(--tp-ink-muted)]" />
              <span>{t.nav.courses}</span>
            </Link>
            <Link
              href="/dashboard/payments"
              onClick={() => setOpen(false)}
              className={itemClass}
              role="menuitem"
            >
              <CreditCard className="h-4 w-4 shrink-0 text-[var(--tp-ink-muted)]" />
              <span>{t.nav.payments}</span>
            </Link>
            <Link
              href="/dashboard/students"
              onClick={() => setOpen(false)}
              className={itemClass}
              role="menuitem"
            >
              <Users className="h-4 w-4 shrink-0 text-[var(--tp-ink-muted)]" />
              <span>{t.nav.students}</span>
            </Link>
            <Link
              href="/dashboard/memberships"
              onClick={() => setOpen(false)}
              className={itemClass}
              role="menuitem"
            >
              <Crown className="h-4 w-4 shrink-0 text-[var(--tp-ink-muted)]" />
              <span>{t.nav.memberships}</span>
            </Link>
            <Link href={profileHref} onClick={() => setOpen(false)} className={itemClass} role="menuitem">
              <UserCircle className="h-4 w-4 shrink-0 text-[var(--tp-ink-muted)]" />
              <span>{locale === 'bn' ? 'অ্যাকাউন্ট সেটিংস' : 'Account Settings'}</span>
            </Link>
            {(user.role === 'teacher' || user.role === 'admin') && (
              <Link href="/teacher" onClick={() => setOpen(false)} className={itemClass} role="menuitem">
                <GraduationCap className="h-4 w-4 shrink-0 text-[var(--tp-ink-muted)]" />
                <span>{t.nav.teacherPortal}</span>
              </Link>
            )}
            {user.role === 'admin' && (
              <Link href="/admin" onClick={() => setOpen(false)} className={itemClass} role="menuitem">
                <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--tp-ink-muted)]" />
                <span>{t.nav.adminConsole}</span>
              </Link>
            )}
          </div>

          <div className="border-t border-slate-200/70 dark:border-slate-800/80" />

          {/* Logout */}
          <div className="p-2">
            <button
              type="button"
              onClick={handleLogout}
              role="menuitem"
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-red-600 transition-colors hover:bg-red-500/10 dark:text-red-400"
            >
              <LogOut className="h-4 w-4 shrink-0" />
              <span>{locale === 'bn' ? 'লগআউট' : 'Log out'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
