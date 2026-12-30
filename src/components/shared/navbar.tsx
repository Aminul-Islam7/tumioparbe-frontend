'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  BookOpen,
  CreditCard,
  GraduationCap,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  UserCircle,
} from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';
import { useI18n } from '@/i18n/provider';
import Logo from '@/components/shared/logo';
import LightDarkSwitch from '@/components/shared/light-dark-switch';
import { LanguageSwitch } from '@/components/shared/language-switch';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { cn } from '@/lib/utils';

export default function Navbar() {
  const { locale, t } = useI18n();
  const { user, loading, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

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

  const mobileLinkClass = (href: string) =>
    cn(
      'flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors',
      pathname === href || (href !== '/' && pathname?.startsWith(`${href}/`))
        ? 'bg-[var(--tp-cta-soft)] text-[var(--tp-cta)]'
        : 'text-[var(--tp-ink-muted)] hover:bg-[var(--tp-surface-subtle)] hover:text-[var(--tp-ink)]'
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

        {/* Desktop Right Controls */}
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
            onClick={() => setMobileOpen(true)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[var(--tp-surface-subtle)] text-[var(--tp-ink)]"
            aria-label="Open Menu"
          >
            <Menu className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Mobile Right-Side Sheet (Portal-rendered via Base UI Dialog) */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="right" className="w-[300px] p-0">
          <SheetHeader className="mb-0 flex-row items-center justify-between border-b border-slate-200/70 px-5 py-4 pr-14 dark:border-slate-800/80">
            <SheetTitle className="sr-only">Navigation</SheetTitle>
            <Logo size="small" />
          </SheetHeader>

          <div className="flex flex-1 flex-col overflow-y-auto px-4 py-4">
            {/* Primary Links */}
            <nav className="flex flex-col gap-1">
              <Link href="/" onClick={() => setMobileOpen(false)} className={mobileLinkClass('/')}>
                <Home className="h-4 w-4 shrink-0" />
                <span>{locale === 'bn' ? 'হোম' : 'Home'}</span>
              </Link>
              <Link
                href="/#courses"
                onClick={() => setMobileOpen(false)}
                className={mobileLinkClass('/dashboard/courses')}
              >
                <BookOpen className="h-4 w-4 shrink-0" />
                <span>{locale === 'bn' ? 'কোর্সসমূহ' : 'Browse Courses'}</span>
              </Link>
            </nav>

            {/* Secondary Section */}
            <div className="mt-4 border-t border-slate-200/70 pt-4 dark:border-slate-800/80">
              <p className="mb-2 px-3.5 text-xs font-semibold text-[var(--tp-ink-muted)]">
                {locale === 'bn' ? 'আরও দেখুন' : 'Explore'}
              </p>
              <nav className="flex flex-col gap-0.5">
                <Link
                  href="/#how-it-works"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl px-3.5 py-2 text-sm font-medium text-[var(--tp-ink)] transition-colors hover:bg-[var(--tp-surface-subtle)]"
                >
                  {locale === 'bn' ? 'কীভাবে শিখবে' : 'How it Works'}
                </Link>
                <Link
                  href="/#support"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl px-3.5 py-2 text-sm font-medium text-[var(--tp-ink)] transition-colors hover:bg-[var(--tp-surface-subtle)]"
                >
                  {locale === 'bn' ? 'যোগাযোগ' : 'Contact'}
                </Link>
                <Link
                  href="/dashboard/memberships"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl px-3.5 py-2 text-sm font-medium text-[var(--tp-ink)] transition-colors hover:bg-[var(--tp-surface-subtle)]"
                >
                  {t.nav.memberships}
                </Link>
              </nav>
            </div>
          </div>

          {/* Footer: Auth vs Unauth */}
          <SheetFooter className="border-t border-slate-200/70 px-4 py-4 dark:border-slate-800/80">
            {user ? (
              <div className="space-y-3">
                <div className="flex items-center gap-3 px-1">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--tp-cta-soft)] text-[var(--tp-cta)]">
                    <UserCircle className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-[var(--tp-ink)]">{user.name}</p>
                    <p className="truncate text-xs text-[var(--tp-ink-muted)]">{user.phone}</p>
                  </div>
                </div>

                <div className="flex flex-col gap-0.5 border-t border-slate-200/70 pt-2.5 dark:border-slate-800/80">
                  <Link
                    href="/dashboard"
                    onClick={() => setMobileOpen(false)}
                    className={mobileLinkClass('/dashboard')}
                  >
                    <LayoutDashboard className="h-4 w-4 shrink-0" />
                    <span>{t.nav.dashboard}</span>
                  </Link>
                  <Link
                    href="/dashboard/payments"
                    onClick={() => setMobileOpen(false)}
                    className={mobileLinkClass('/dashboard/payments')}
                  >
                    <CreditCard className="h-4 w-4 shrink-0" />
                    <span>{t.nav.payments}</span>
                  </Link>
                  <Link
                    href="/dashboard/account"
                    onClick={() => setMobileOpen(false)}
                    className={mobileLinkClass('/dashboard/account')}
                  >
                    <UserCircle className="h-4 w-4 shrink-0" />
                    <span>{locale === 'bn' ? 'অ্যাকাউন্ট সেটিংস' : 'Account Settings'}</span>
                  </Link>
                  {(user.role === 'teacher' || user.role === 'admin') && (
                    <Link
                      href="/teacher"
                      onClick={() => setMobileOpen(false)}
                      className={mobileLinkClass('/teacher')}
                    >
                      <GraduationCap className="h-4 w-4 shrink-0" />
                      <span>{t.nav.teacherPortal}</span>
                    </Link>
                  )}
                  {user.role === 'admin' && (
                    <Link
                      href="/admin"
                      onClick={() => setMobileOpen(false)}
                      className={mobileLinkClass('/admin')}
                    >
                      <ShieldCheck className="h-4 w-4 shrink-0" />
                      <span>{t.nav.adminConsole}</span>
                    </Link>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex h-10 w-full items-center justify-center rounded-full bg-red-500/10 text-sm font-semibold text-red-600 transition-colors hover:bg-red-500/15 dark:text-red-400"
                >
                  {locale === 'bn' ? 'লগআউট' : 'Log out'}
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <Link href="/login" onClick={() => setMobileOpen(false)}>
                  <Button className="h-11 w-full rounded-full font-bold">
                    {locale === 'bn' ? 'লগ-ইন' : 'Log in'}
                  </Button>
                </Link>
                <Link href="/register" onClick={() => setMobileOpen(false)}>
                  <Button variant="outline" className="h-11 w-full rounded-full font-semibold">
                    {locale === 'bn' ? 'অ্যাকাউন্ট খুলুন' : 'Create account'}
                  </Button>
                </Link>
              </div>
            )}
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </header>
  );
}
