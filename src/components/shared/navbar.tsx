'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { LogOut, Menu, X, GraduationCap, ShieldCheck, LayoutDashboard } from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';
import { useI18n } from '@/i18n/provider';
import { LanguageSwitch } from '@/components/shared/language-switch';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export default function Navbar() {
  const { t } = useI18n();
  const { user, loading, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    setMobileOpen(false);
    router.push('/');
    router.refresh();
  };

  const navLinkClass = (href: string) =>
    cn(
      'rounded-xl px-3 py-2 text-sm font-medium transition-colors',
      pathname === href || pathname.startsWith(`${href}/`)
        ? 'bg-primary/15 text-primary font-semibold'
        : 'text-muted-foreground hover:bg-muted hover:text-foreground'
    );

  return (
    <header className="sticky top-0 z-40 w-full border-b border-border/70 bg-background/85 backdrop-blur-md">
      <div className="container mx-auto flex h-16 max-w-7xl items-center justify-between px-4">
        <Link href="/" className="flex items-center gap-2.5 font-extrabold tracking-tight text-lg">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
            TP
          </span>
          <span>{t.common.appName}</span>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden items-center gap-1 md:flex">
          <Link href="/" className={navLinkClass('/')}>
            {t.nav.home}
          </Link>
          <Link href="/dashboard/courses" className={navLinkClass('/dashboard/courses')}>
            {t.nav.courses}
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

        <div className="hidden items-center gap-2 md:flex">
          <LanguageSwitch />
          {!loading && user ? (
            <div className="flex items-center gap-2">
              <Link
                href="/dashboard/profile"
                className="rounded-xl border border-border px-3 py-1.5 text-xs font-semibold hover:bg-muted"
              >
                {user.name}
              </Link>
              <Button variant="ghost" size="sm" onClick={handleLogout} aria-label={t.nav.logout}>
                <LogOut className="h-4 w-4" />
              </Button>
            </div>
          ) : !loading ? (
            <div className="flex items-center gap-2">
              <Link href="/login">
                <Button variant="ghost" size="sm">
                  {t.nav.login}
                </Button>
              </Link>
              <Link href="/register">
                <Button size="sm">{t.nav.register}</Button>
              </Link>
            </div>
          ) : null}
        </div>

        {/* Mobile Menu Trigger */}
        <div className="flex items-center gap-2 md:hidden">
          <LanguageSwitch />
          <button
            type="button"
            onClick={() => setMobileOpen((o) => !o)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-border"
            aria-label="Toggle Menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="border-t border-border bg-background px-4 py-4 md:hidden">
          <div className="flex flex-col gap-1.5">
            <Link href="/" onClick={() => setMobileOpen(false)} className={navLinkClass('/')}>
              {t.nav.home}
            </Link>
            <Link
              href="/dashboard/courses"
              onClick={() => setMobileOpen(false)}
              className={navLinkClass('/dashboard/courses')}
            >
              {t.nav.courses}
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
                  href="/dashboard/students"
                  onClick={() => setMobileOpen(false)}
                  className={navLinkClass('/dashboard/students')}
                >
                  {t.nav.students}
                </Link>
                <Link
                  href="/dashboard/payments"
                  onClick={() => setMobileOpen(false)}
                  className={navLinkClass('/dashboard/payments')}
                >
                  {t.nav.payments}
                </Link>
                <Link
                  href="/dashboard/profile"
                  onClick={() => setMobileOpen(false)}
                  className={navLinkClass('/dashboard/profile')}
                >
                  {t.nav.profile}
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

            <div className="mt-3 border-t border-border pt-3">
              {user ? (
                <Button variant="outline" className="w-full justify-center" onClick={handleLogout}>
                  <LogOut className="mr-2 h-4 w-4" />
                  {t.nav.logout}
                </Button>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Link href="/login" onClick={() => setMobileOpen(false)}>
                    <Button variant="outline" className="w-full">
                      {t.nav.login}
                    </Button>
                  </Link>
                  <Link href="/register" onClick={() => setMobileOpen(false)}>
                    <Button className="w-full">{t.nav.register}</Button>
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
