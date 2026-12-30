'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { LogOut, Menu, X, GraduationCap, ShieldCheck, LayoutDashboard } from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';
import { useI18n } from '@/i18n/provider';
import Logo from '@/components/shared/logo';
import LightDarkSwitch from '@/components/shared/light-dark-switch';
import { LanguageSwitch } from '@/components/shared/language-switch';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export default function Navbar() {
  const { locale, t } = useI18n();
  const { user, loading, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  // Hide global top navbar inside dashboard/teacher/admin shells that have their own header + sidebar
  if (
    pathname?.startsWith('/dashboard') ||
    pathname?.startsWith('/teacher') ||
    pathname?.startsWith('/admin')
  ) {
    return null;
  }

  const handleLogout = async () => {
    await logout();
    setMobileOpen(false);
    router.push('/');
    router.refresh();
  };

  const navLinkClass = (href: string) =>
    cn(
      'rounded-full px-3.5 py-2 text-sm font-semibold transition-colors',
      pathname === href || (href !== '/' && pathname?.startsWith(`${href}/`))
        ? 'bg-[var(--tp-cta-soft)] text-[var(--tp-cta)]'
        : 'text-[var(--tp-ink-muted)] hover:text-[var(--tp-ink)] hover:bg-[var(--tp-surface-subtle)]'
    );

  return (
    <header className="sticky top-0 z-40 w-full bg-[var(--tp-surface)]/85 backdrop-blur-xl shadow-[0_1px_16px_rgba(15,23,42,0.05)] dark:shadow-[0_1px_20px_rgba(0,0,0,0.4)]">
      <div className="mx-auto flex h-18 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Logo size="medium" />

        {/* Desktop Nav */}
        <nav className="hidden items-center gap-1 md:flex">
          <Link href="/" className={navLinkClass('/')}>
            {locale === 'bn' ? 'হোম' : 'Home'}
          </Link>
          <Link href="/#courses" className={navLinkClass('/dashboard/courses')}>
            {locale === 'bn' ? 'কোর্সসমূহ' : 'Courses'}
          </Link>
          <Link href="/#how-it-works" className={navLinkClass('/#how-it-works')}>
            {locale === 'bn' ? 'কীভাবে শিখবে' : 'How it Works'}
          </Link>
          <Link href="/#support" className={navLinkClass('/#support')}>
            {locale === 'bn' ? 'যোগাযোগ' : 'Contact'}
          </Link>
          {user && (
            <Link href="/dashboard" className={navLinkClass('/dashboard')}>
              <span className="inline-flex items-center gap-1.5">
                <LayoutDashboard className="h-4 w-4" />
                {t.nav.dashboard}
              </span>
            </Link>
          )}
          {user && (user.role === 'teacher' || user.role === 'admin') && (
            <Link href="/teacher" className={navLinkClass('/teacher')}>
              <span className="inline-flex items-center gap-1.5">
                <GraduationCap className="h-4 w-4" />
                {t.nav.teacherPortal}
              </span>
            </Link>
          )}
          {user && user.role === 'admin' && (
            <Link href="/admin" className={navLinkClass('/admin')}>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4" />
                {t.nav.adminConsole}
              </span>
            </Link>
          )}
        </nav>

        {/* Right Controls: Theme Toggle + Language + Auth */}
        <div className="hidden items-center gap-2.5 md:flex">
          <LightDarkSwitch />
          <LanguageSwitch />
          {!loading && user ? (
            <div className="flex items-center gap-2">
              <Link
                href="/dashboard/account"
                className="rounded-full bg-[var(--tp-surface-subtle)] px-3.5 py-1.5 text-xs font-semibold text-[var(--tp-ink)] hover:opacity-90 transition-opacity"
              >
                {user.name}
              </Link>
              <Button variant="ghost" size="icon" onClick={handleLogout} aria-label={t.nav.logout}>
                <LogOut className="h-4 w-4" />
              </Button>
            </div>
          ) : !loading ? (
            <div className="flex items-center gap-2">
              <Link
                href="/login"
                className="px-3.5 py-2 text-sm font-bold text-[var(--tp-course-accent)] hover:opacity-80 transition-opacity"
              >
                {locale === 'bn' ? 'লগ-ইন' : 'Log In'}
              </Link>
              <Link href="/register">
                <Button size="sm" className="px-5">
                  {locale === 'bn' ? 'রেজিস্ট্রেশন' : 'Register'}
                </Button>
              </Link>
            </div>
          ) : null}
        </div>

        {/* Mobile Controls */}
        <div className="flex items-center gap-1.5 md:hidden">
          <LightDarkSwitch />
          <LanguageSwitch />
          <button
            type="button"
            onClick={() => setMobileOpen((o) => !o)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[var(--tp-surface-subtle)] text-[var(--tp-ink)]"
            aria-label="Toggle Menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Right-Side Nav Sheet */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-sm md:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}
      <aside
        aria-hidden={!mobileOpen}
        className={cn(
          'fixed inset-y-0 right-0 z-50 flex w-72 flex-col bg-[var(--tp-surface)] p-5 shadow-2xl transition-transform duration-300 ease-out md:hidden',
          mobileOpen ? 'translate-x-0' : 'translate-x-full pointer-events-none'
        )}
      >
        <div className="mb-4 flex items-center justify-between">
          <Logo size="small" />
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[var(--tp-surface-subtle)] text-[var(--tp-ink)]"
            aria-label="Close Menu"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex flex-1 flex-col gap-1.5 overflow-y-auto">
          <Link href="/" onClick={() => setMobileOpen(false)} className={navLinkClass('/')}>
            {locale === 'bn' ? 'হোম' : 'Home'}
          </Link>
          <Link
            href="/#courses"
            onClick={() => setMobileOpen(false)}
            className={navLinkClass('/dashboard/courses')}
          >
            {locale === 'bn' ? 'কোর্সসমূহ' : 'Courses'}
          </Link>
          <Link
            href="/#how-it-works"
            onClick={() => setMobileOpen(false)}
            className={navLinkClass('/#how-it-works')}
          >
            {locale === 'bn' ? 'কীভাবে শিখবে' : 'How it Works'}
          </Link>
          <Link
            href="/#support"
            onClick={() => setMobileOpen(false)}
            className={navLinkClass('/#support')}
          >
            {locale === 'bn' ? 'যোগাযোগ' : 'Contact'}
          </Link>
          {user && (
            <>
              <Link
                href="/dashboard"
                onClick={() => setMobileOpen(false)}
                className={navLinkClass('/dashboard')}
              >
                {t.nav.dashboard}
              </Link>
              <Link
                href="/dashboard/payments"
                onClick={() => setMobileOpen(false)}
                className={navLinkClass('/dashboard/payments')}
              >
                {t.nav.payments}
              </Link>
              <Link
                href="/dashboard/account"
                onClick={() => setMobileOpen(false)}
                className={navLinkClass('/dashboard/account')}
              >
                {locale === 'bn' ? 'অ্যাকাউন্ট সেটিংস' : 'Account Settings'}
              </Link>
            </>
          )}
          {user && (user.role === 'teacher' || user.role === 'admin') && (
            <Link
              href="/teacher"
              onClick={() => setMobileOpen(false)}
              className={navLinkClass('/teacher')}
            >
              {t.nav.teacherPortal}
            </Link>
          )}
          {user && user.role === 'admin' && (
            <Link
              href="/admin"
              onClick={() => setMobileOpen(false)}
              className={navLinkClass('/admin')}
            >
              {t.nav.adminConsole}
            </Link>
          )}
        </nav>

        <div className="mt-4 pt-4 border-t border-slate-200/70 dark:border-slate-800/80 flex flex-col gap-2">
          {user ? (
            <Button variant="outline" className="w-full" onClick={handleLogout}>
              <LogOut className="h-4 w-4" />
              {t.nav.logout}
            </Button>
          ) : (
            <div className="grid grid-cols-2 gap-2.5">
              <Link href="/login" onClick={() => setMobileOpen(false)}>
                <Button variant="outline" className="w-full">
                  {locale === 'bn' ? 'লগ-ইন' : 'Log In'}
                </Button>
              </Link>
              <Link href="/register" onClick={() => setMobileOpen(false)}>
                <Button className="w-full">
                  {locale === 'bn' ? 'রেজিস্ট্রেশন' : 'Register'}
                </Button>
              </Link>
            </div>
          )}
        </div>
      </aside>
    </header>
  );
}
