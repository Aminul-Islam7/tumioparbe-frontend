'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import {
  ChevronRight,
  Home,
  LogOut,
  Menu,
  UserCircle,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';
import { useI18n } from '@/i18n/provider';
import { cn } from '@/lib/utils';
import LightDarkSwitch from '@/components/shared/light-dark-switch';
import { LanguageSwitch } from '@/components/shared/language-switch';

export type PortalAccent =
  | 'bubblegum'
  | 'sky'
  | 'lavender'
  | 'tangerine'
  | 'emerald'
  | 'amber'
  | 'rose'
  | 'neutral';

export interface PortalNavLink {
  href: string;
  label: string;
  shortLabel?: string;
  icon: LucideIcon;
  accent?: PortalAccent;
  exact?: boolean;
}

interface PortalShellProps {
  portalName: string;
  portalBadge?: string;
  homeHref: string;
  pageTitle: string;
  navLinks: PortalNavLink[];
  extraLinks?: PortalNavLink[];
  bottomLinks?: PortalNavLink[];
  profileHref?: string;
  allowedRoles?: Array<'user' | 'teacher' | 'admin'>;
  accentTheme?: 'parent' | 'teacher' | 'admin';
  children: React.ReactNode;
}

const ACCENT_ACTIVE: Record<PortalAccent, string> = {
  bubblegum:
    'bg-[var(--tp-cta-soft)] text-[var(--tp-cta)] lg:shadow-[inset_3px_0_0_var(--tp-cta)]',
  sky: 'bg-[var(--tp-course-soft)] text-[var(--tp-course-accent)] lg:shadow-[inset_3px_0_0_var(--tp-course-accent)]',
  lavender:
    'bg-[var(--tp-student-soft)] text-[var(--tp-student-accent)] lg:shadow-[inset_3px_0_0_var(--tp-student-accent)]',
  tangerine:
    'bg-[var(--tp-payment-soft)] text-[var(--tp-payment-accent)] lg:shadow-[inset_3px_0_0_var(--tp-payment-accent)]',
  emerald:
    'bg-[var(--tp-live-soft)] text-[var(--tp-live-accent)] lg:shadow-[inset_3px_0_0_var(--tp-live-accent)]',
  amber:
    'bg-[var(--tp-coupon-soft)] text-[var(--tp-coupon-accent)] lg:shadow-[inset_3px_0_0_var(--tp-coupon-accent)]',
  rose: 'bg-[var(--tp-sms-soft)] text-[var(--tp-sms-accent)] lg:shadow-[inset_3px_0_0_var(--tp-sms-accent)]',
  neutral:
    'bg-[var(--tp-surface-subtle)] text-[var(--tp-ink)] lg:shadow-[inset_3px_0_0_var(--tp-ink)]',
};

const BOTTOM_ACTIVE: Record<PortalAccent, string> = {
  bubblegum: 'bg-[var(--tp-cta-soft)] text-[var(--tp-cta)]',
  sky: 'bg-[var(--tp-course-soft)] text-[var(--tp-course-accent)]',
  lavender: 'bg-[var(--tp-student-soft)] text-[var(--tp-student-accent)]',
  tangerine: 'bg-[var(--tp-payment-soft)] text-[var(--tp-payment-accent)]',
  emerald: 'bg-[var(--tp-live-soft)] text-[var(--tp-live-accent)]',
  amber: 'bg-[var(--tp-coupon-soft)] text-[var(--tp-coupon-accent)]',
  rose: 'bg-[var(--tp-sms-soft)] text-[var(--tp-sms-accent)]',
  neutral: 'bg-[var(--tp-surface-subtle)] text-[var(--tp-ink)]',
};

export function PortalShell({
  portalName,
  portalBadge,
  homeHref,
  pageTitle,
  navLinks,
  extraLinks = [],
  bottomLinks,
  profileHref = '/dashboard/account',
  allowedRoles,
  accentTheme = 'parent',
  children,
}: PortalShellProps) {
  const { user, loading, logout } = useAuth();
  const { locale } = useI18n();
  const pathname = usePathname();
  const router = useRouter();
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isHeaderVisible, setIsHeaderVisible] = useState(true);
  const lastScrollYRef = useRef(0);
  const mainRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!loading && !user) {
      router.replace(`/login?next=${encodeURIComponent(pathname || homeHref)}`);
    }
  }, [loading, user, router, pathname, homeHref]);

  useEffect(() => {
    setIsMobileSidebarOpen(false);
  }, [pathname]);

  useEffect(() => {
    document.body.style.overflow = isMobileSidebarOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [isMobileSidebarOpen]);

  const handleScroll = useCallback(() => {
    const el = mainRef.current;
    if (!el || window.innerWidth >= 1024) {
      setIsHeaderVisible(true);
      return;
    }
    const y = el.scrollTop;
    if (y > lastScrollYRef.current && y > 64) {
      setIsHeaderVisible(false);
    } else {
      setIsHeaderVisible(true);
    }
    lastScrollYRef.current = y;
  }, []);

  useEffect(() => {
    const el = mainRef.current;
    if (!el) return;
    el.addEventListener('scroll', handleScroll, { passive: true });
    return () => el.removeEventListener('scroll', handleScroll);
  }, [handleScroll]);

  const handleLogout = async () => {
    await logout();
    router.push('/');
    router.refresh();
  };

  const isLinkActive = (link: PortalNavLink) =>
    link.exact
      ? pathname === link.href
      : pathname === link.href || pathname?.startsWith(`${link.href}/`);

  const defaultAccent: PortalAccent =
    accentTheme === 'teacher' ? 'sky' : accentTheme === 'admin' ? 'bubblegum' : 'bubblegum';

  const resolvedBottom = bottomLinks ?? navLinks.slice(0, 4);

  const badgeClass =
    accentTheme === 'teacher'
      ? 'text-[var(--tp-course-accent)]'
      : accentTheme === 'admin'
        ? 'text-[var(--tp-cta)]'
        : 'text-[var(--tp-ink-muted)]';

  const SidebarInner = () => (
    <>
      <div className="px-5 py-4">
        <Link
          href={homeHref}
          onClick={() => setIsMobileSidebarOpen(false)}
          className="group flex items-center gap-3"
        >
          <div className="relative h-9 w-9 shrink-0 transition-transform group-hover:scale-105">
            <Image
              src="/logo.png"
              alt="Tumio Parbe"
              fill
              className="object-contain object-left"
              sizes="36px"
            />
          </div>
          <div className="min-w-0 leading-tight">
            <span className="block truncate text-base font-extrabold text-[var(--tp-ink)]">
              {portalName}
            </span>
            {portalBadge && (
              <span className={cn('block text-[11px] font-semibold', badgeClass)}>
                {portalBadge}
              </span>
            )}
          </div>
        </Link>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-2">
        {navLinks.map((link) => {
          const active = isLinkActive(link);
          const Icon = link.icon;
          const accent = link.accent ?? defaultAccent;
          return (
            <Link
              key={link.href}
              href={link.href}
              onClick={() => setIsMobileSidebarOpen(false)}
              className={cn(
                'flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors',
                active
                  ? ACCENT_ACTIVE[accent]
                  : 'text-[var(--tp-ink-muted)] hover:bg-[var(--tp-surface-subtle)] hover:text-[var(--tp-ink)]'
              )}
            >
              <Icon className="h-[18px] w-[18px] shrink-0" />
              <span className="truncate">{link.label}</span>
              {active && <ChevronRight className="ml-auto hidden h-4 w-4 shrink-0 opacity-80 lg:block" />}
            </Link>
          );
        })}

        {extraLinks.length > 0 && (
          <div className="mt-4 space-y-1 border-t border-slate-200/70 pt-4 dark:border-slate-800/80">
            {extraLinks.map((link) => {
              const Icon = link.icon;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setIsMobileSidebarOpen(false)}
                  className="flex items-center gap-3 rounded-xl px-3.5 py-2 text-sm font-medium text-[var(--tp-ink-muted)] transition-colors hover:bg-[var(--tp-surface-subtle)] hover:text-[var(--tp-ink)]"
                >
                  <Icon className="h-[18px] w-[18px] shrink-0" />
                  <span className="truncate">{link.label}</span>
                </Link>
              );
            })}
          </div>
        )}
      </nav>

      <div className="space-y-1 border-t border-slate-200/70 p-3 dark:border-slate-800/80">
        <Link
          href={profileHref}
          onClick={() => setIsMobileSidebarOpen(false)}
          className={cn(
            'flex items-center gap-3 rounded-xl px-3.5 py-2 text-sm font-medium transition-colors',
            pathname === profileHref || pathname?.startsWith(`${profileHref}/`)
              ? ACCENT_ACTIVE[defaultAccent]
              : 'text-[var(--tp-ink-muted)] hover:bg-[var(--tp-surface-subtle)] hover:text-[var(--tp-ink)]'
          )}
        >
          <UserCircle className="h-[18px] w-[18px] shrink-0" />
          <span>{locale === 'bn' ? 'অ্যাকাউন্ট সেটিংস' : 'Account Settings'}</span>
        </Link>
        <Link
          href="/"
          onClick={() => setIsMobileSidebarOpen(false)}
          className="flex items-center gap-3 rounded-xl px-3.5 py-2 text-sm font-medium text-[var(--tp-ink-muted)] transition-colors hover:bg-[var(--tp-surface-subtle)] hover:text-[var(--tp-ink)]"
        >
          <Home className="h-[18px] w-[18px] shrink-0" />
          <span>{locale === 'bn' ? 'হোম পেজ' : 'Back to Home'}</span>
        </Link>
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2 text-sm font-medium text-[var(--tp-ink-muted)] transition-colors hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/30 dark:hover:text-red-400"
        >
          <LogOut className="h-[18px] w-[18px] shrink-0" />
          <span>{locale === 'bn' ? 'লগআউট' : 'Sign Out'}</span>
        </button>
      </div>
    </>
  );

  const isForbidden =
    !loading && user && allowedRoles && !allowedRoles.includes(user.role);

  return (
    <div className="flex min-h-screen bg-[var(--tp-canvas)]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col bg-[var(--tp-surface)] shadow-[1px_0_24px_rgba(15,23,42,0.04)] dark:shadow-[1px_0_24px_rgba(0,0,0,0.45)] lg:flex">
        <SidebarInner />
      </aside>

      {/* Mobile Drawer Backdrop */}
      {isMobileSidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-sm lg:hidden"
          onClick={() => setIsMobileSidebarOpen(false)}
        />
      )}

      {/* Mobile Drawer */}
      <aside
        className={cn(
          'fixed inset-y-0 right-0 z-50 flex w-72 flex-col bg-[var(--tp-surface)] shadow-2xl transition-transform duration-300 ease-out lg:hidden',
          isMobileSidebarOpen ? 'translate-x-0' : 'translate-x-full'
        )}
      >
        <button
          type="button"
          onClick={() => setIsMobileSidebarOpen(false)}
          className="absolute right-3 top-3 rounded-full p-2 text-[var(--tp-ink-muted)] hover:bg-[var(--tp-surface-subtle)]"
          aria-label="Close sidebar"
        >
          <X className="h-5 w-5" />
        </button>
        <SidebarInner />
      </aside>

      {/* Main Content Area */}
      <div className="flex h-screen min-w-0 flex-1 flex-col overflow-hidden">
        <header
          className={cn(
            'z-30 bg-[var(--tp-surface)]/90 px-4 py-3 backdrop-blur-xl shadow-[0_1px_16px_rgba(15,23,42,0.04)] dark:shadow-[0_1px_20px_rgba(0,0,0,0.4)] transition-transform duration-300 sm:px-6',
            'fixed left-0 right-0 top-0 lg:relative lg:shrink-0',
            !isHeaderVisible && '-translate-y-full lg:translate-y-0'
          )}
        >
          <div className="flex items-center justify-between gap-2 sm:gap-4">
            <div className="flex min-w-0 items-center gap-2.5">
              <Link href={homeHref} className="shrink-0 lg:hidden">
                <div className="relative h-8 w-8">
                  <Image src="/logo.png" alt="Tumio Parbe" fill className="object-contain" sizes="32px" />
                </div>
              </Link>
              <h1 className="truncate text-lg font-extrabold tracking-tight text-[var(--tp-ink)] sm:text-xl lg:text-2xl">
                {pageTitle}
              </h1>
            </div>

            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
              <LanguageSwitch />
              {user && (
                <Link
                  href={profileHref}
                  className="hidden items-center gap-2 rounded-full bg-[var(--tp-surface-subtle)] py-1 pl-1 pr-3 transition-opacity hover:opacity-90 md:flex"
                >
                  <span
                    className={cn(
                      'flex h-7 w-7 items-center justify-center rounded-full',
                      accentTheme === 'teacher'
                        ? 'bg-[var(--tp-course-soft)] text-[var(--tp-course-accent)]'
                        : 'bg-[var(--tp-cta-soft)] text-[var(--tp-cta)]'
                    )}
                  >
                    <UserCircle className="h-4 w-4" />
                  </span>
                  <span className="hidden max-w-[140px] truncate text-xs font-semibold text-[var(--tp-ink)] md:block">
                    {user.name}
                  </span>
                </Link>
              )}
              <LightDarkSwitch />
              <button
                type="button"
                onClick={() => setIsMobileSidebarOpen((v) => !v)}
                className="rounded-xl p-2 text-[var(--tp-ink)] hover:bg-[var(--tp-surface-subtle)] lg:hidden"
                aria-label="Open menu"
              >
                <Menu className="h-5 w-5" />
              </button>
            </div>
          </div>
        </header>

        <main
          ref={mainRef}
          className="flex-1 overflow-y-auto px-4 pb-24 pt-20 sm:px-6 sm:pt-22 lg:px-8 lg:py-7"
        >
          {isForbidden ? (
            <div className="tp-surface-card mx-auto mt-16 max-w-md rounded-3xl p-8 text-center space-y-4">
              <h2 className="text-xl font-bold text-[var(--tp-ink)]">
                {locale === 'bn' ? 'অ্যাক্সেস নেই' : 'Access Restricted'}
              </h2>
              <p className="text-sm text-[var(--tp-ink-muted)]">
                {locale === 'bn'
                  ? 'এই পোর্টালটি ব্যবহারের অনুমতি আপনার অ্যাকাউন্টে নেই।'
                  : 'Your account does not have permission to view this portal.'}
              </p>
              <Link
                href="/dashboard"
                className="inline-flex h-10 items-center justify-center rounded-full bg-[var(--tp-cta)] px-6 text-sm font-bold text-white"
              >
                {locale === 'bn' ? 'ড্যাশবোর্ডে ফিরুন' : 'Go to Dashboard'}
              </Link>
            </div>
          ) : (
            <div className="mx-auto max-w-7xl">{children}</div>
          )}
        </main>

        {/* Mobile Bottom Bar */}
        <nav className="fixed bottom-0 left-0 right-0 z-30 flex items-stretch bg-[var(--tp-surface)]/95 px-1 py-1.5 backdrop-blur-xl shadow-[0_-4px_20px_rgba(15,23,42,0.08)] dark:shadow-[0_-4px_24px_rgba(0,0,0,0.5)] lg:hidden">
          {resolvedBottom.map((link) => {
            const active = isLinkActive(link);
            const Icon = link.icon;
            const accent = link.accent ?? defaultAccent;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  'mx-0.5 flex flex-1 flex-col items-center justify-center rounded-xl py-1.5 text-[11px] font-medium transition-colors',
                  active ? BOTTOM_ACTIVE[accent] : 'text-[var(--tp-ink-muted)]'
                )}
              >
                <Icon className="h-[18px] w-[18px]" strokeWidth={active ? 2.4 : 1.75} />
                <span className="mt-0.5 truncate">{link.shortLabel || link.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
