'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  BookOpen,
  CreditCard,
  Home,
  Users,
  UserCircle,
  ChevronRight,
  Menu,
  X,
  Crown,
  LogOut,
  Shield,
  GraduationCap,
} from 'lucide-react';
import Image from 'next/image';
import { useAuth } from '@/hooks/use-auth';
import { useI18n } from '@/i18n/provider';
import { cn } from '@/lib/utils';
import LightDarkSwitch from '@/components/shared/light-dark-switch';
import { LanguageSwitch } from '@/components/shared/language-switch';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user, loading, logout } = useAuth();
  const { locale } = useI18n();
  const pathname = usePathname();
  const router = useRouter();
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isHeaderVisible, setIsHeaderVisible] = useState(true);
  const [lastScrollY, setLastScrollY] = useState(0);
  const mainRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!loading && !user) {
      router.replace(`/login?next=${encodeURIComponent(pathname || '/dashboard')}`);
    }
  }, [loading, user, router, pathname]);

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
    if (!mainRef.current) return;
    const currentScrollY = mainRef.current.scrollTop;
    if (window.innerWidth >= 1024) {
      setIsHeaderVisible(true);
      return;
    }
    if (currentScrollY > lastScrollY && currentScrollY > 60) {
      setIsHeaderVisible(false);
    } else {
      setIsHeaderVisible(true);
    }
    setLastScrollY(currentScrollY);
  }, [lastScrollY]);

  useEffect(() => {
    const el = mainRef.current;
    if (!el) return;
    el.addEventListener('scroll', handleScroll, { passive: true });
    return () => el.removeEventListener('scroll', handleScroll);
  }, [handleScroll]);

  const handleLogout = async () => {
    await logout();
    router.push('/');
  };

  const sidebarLinks = [
    {
      href: '/dashboard',
      label: locale === 'bn' ? 'ক্লাসরুম ও ড্যাশবোর্ড' : 'Classrooms',
      shortLabel: locale === 'bn' ? 'ড্যাশবোর্ড' : 'Home',
      icon: LayoutDashboard,
      color: 'primary',
    },
    {
      href: '/dashboard/courses',
      label: locale === 'bn' ? 'কোর্সসমূহ' : 'Courses',
      shortLabel: locale === 'bn' ? 'কোর্স' : 'Courses',
      icon: BookOpen,
      color: 'secondary',
    },
    {
      href: '/dashboard/payments',
      label: locale === 'bn' ? 'পেমেন্ট ও রসিদ' : 'Payments',
      shortLabel: locale === 'bn' ? 'পেমেন্ট' : 'Payments',
      icon: CreditCard,
      color: 'tangerine',
    },
    {
      href: '/dashboard/students',
      label: locale === 'bn' ? 'শিক্ষার্থী প্রোফাইল' : 'Students',
      shortLabel: locale === 'bn' ? 'শিক্ষার্থী' : 'Students',
      icon: Users,
      color: 'lavender',
    },
    {
      href: '/dashboard/memberships',
      label: locale === 'bn' ? 'সদস্যপদ' : 'Memberships',
      shortLabel: locale === 'bn' ? 'সদস্যপদ' : 'Member',
      icon: Crown,
      color: 'tangerine',
    },
  ];

  const bottomNavLinks = sidebarLinks.slice(0, 4);

  const pageTitle = (() => {
    if (pathname?.startsWith('/dashboard/classrooms')) {
      return locale === 'bn' ? 'ক্লাসরুম' : 'Classroom';
    }
    const map: Record<string, string> = {
      '/dashboard': locale === 'bn' ? 'ড্যাশবোর্ড' : 'Overview',
      '/dashboard/profile': locale === 'bn' ? 'প্রোফাইল ও ডিভাইস' : 'Profile & Devices',
      '/dashboard/students': locale === 'bn' ? 'শিক্ষার্থী প্রোফাইল' : 'Students',
      '/dashboard/courses': locale === 'bn' ? 'কোর্সসমূহ' : 'Courses',
      '/dashboard/enroll': locale === 'bn' ? 'ভর্তি ফর্ম' : 'Enrollment',
      '/dashboard/payments': locale === 'bn' ? 'পেমেন্ট ও রসিদ' : 'Payments & Receipts',
      '/dashboard/memberships': locale === 'bn' ? 'সদস্যপদ' : 'Memberships',
    };
    return map[pathname ?? ''] || (locale === 'bn' ? 'ড্যাশবোর্ড' : 'Dashboard');
  })();

  const getNavColorClasses = (color: string, isActive: boolean) => {
    const colorMap: Record<string, { active: string; inactive: string }> = {
      primary: {
        active: 'bg-primary-100 dark:bg-primary-900/30 text-primary dark:text-primary-light border-l-4 border-primary',
        inactive: 'text-body-muted hover:bg-primary-50 dark:hover:bg-primary-900/20 hover:text-primary border-l-4 border-transparent',
      },
      secondary: {
        active: 'bg-secondary-100 dark:bg-secondary-900/30 text-secondary dark:text-secondary-light border-l-4 border-secondary',
        inactive: 'text-body-muted hover:bg-secondary-50 dark:hover:bg-secondary-900/20 hover:text-secondary border-l-4 border-transparent',
      },
      lavender: {
        active: 'bg-lavender-100 dark:bg-lavender-900/30 text-lavender-600 dark:text-lavender-400 border-l-4 border-lavender-500',
        inactive: 'text-body-muted hover:bg-lavender-50 dark:hover:bg-lavender-900/20 hover:text-lavender-600 border-l-4 border-transparent',
      },
      tangerine: {
        active: 'bg-tangerine-100 dark:bg-tangerine-900/30 text-tangerine-600 dark:text-tangerine-400 border-l-4 border-tangerine-500',
        inactive: 'text-body-muted hover:bg-tangerine-50 dark:hover:bg-tangerine-900/20 hover:text-tangerine-600 border-l-4 border-transparent',
      },
    };
    return isActive ? colorMap[color].active : colorMap[color].inactive;
  };

  const getBottomNavColorClasses = (color: string, isActive: boolean) => {
    const colorMap: Record<string, { active: string; inactive: string }> = {
      primary: { active: 'bg-primary-100 dark:bg-primary-900/30 text-primary', inactive: 'text-body-muted' },
      secondary: { active: 'bg-secondary-100 dark:bg-secondary-900/30 text-secondary', inactive: 'text-body-muted' },
      lavender: { active: 'bg-lavender-100 dark:bg-lavender-900/30 text-lavender-600', inactive: 'text-body-muted' },
      tangerine: { active: 'bg-tangerine-100 dark:bg-tangerine-900/30 text-tangerine-600', inactive: 'text-body-muted' },
    };
    return isActive ? colorMap[color].active : colorMap[color].inactive;
  };

  const isRoleAdmin = user?.role === 'admin';
  const isRoleTeacher = user?.role === 'teacher' || isRoleAdmin;

  const SidebarContent = () => (
    <>
      <div className="p-5 border-b border-default">
        <Link
          href="/"
          className="flex items-center gap-3 cursor-pointer group"
          onClick={() => setIsMobileSidebarOpen(false)}
        >
          <div className="relative w-10 h-10 group-hover:scale-105 transition-transform shrink-0">
            <Image src="/logo.png" alt="Tumio Parbe" fill className="object-contain object-left" sizes="40px" />
          </div>
          <span className="font-bold text-lg text-heading">তুমিও পারবে</span>
        </Link>
      </div>

      <nav className="p-4 space-y-1 flex-1 overflow-y-auto">
        {sidebarLinks.map((link) => {
          const active = pathname === link.href || (link.href !== '/dashboard' && pathname?.startsWith(link.href));
          return (
            <Link
              key={link.href}
              href={link.href}
              onClick={() => setIsMobileSidebarOpen(false)}
              className={cn(
                'flex items-center gap-3 rounded-xl px-4 py-3 transition-all duration-fast font-medium text-sm',
                getNavColorClasses(link.color, Boolean(active))
              )}
            >
              <link.icon className="w-5 h-5 shrink-0" />
              <span>{link.label}</span>
              {active && <ChevronRight className="w-4 h-4 ml-auto" />}
            </Link>
          );
        })}

        {(isRoleTeacher || isRoleAdmin) && (
          <div className="pt-4 mt-4 border-t border-default space-y-1">
            {isRoleTeacher && (
              <Link
                href="/teacher"
                onClick={() => setIsMobileSidebarOpen(false)}
                className="flex items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-medium text-body-muted hover:bg-neutral-100 dark:hover:bg-neutral-800"
              >
                <GraduationCap className="w-5 h-5 text-[var(--tp-course-accent)]" />
                <span>{locale === 'bn' ? 'টিচার পোর্টাল' : 'Teacher Portal'}</span>
              </Link>
            )}
            {isRoleAdmin && (
              <Link
                href="/admin"
                onClick={() => setIsMobileSidebarOpen(false)}
                className="flex items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-medium text-body-muted hover:bg-neutral-100 dark:hover:bg-neutral-800"
              >
                <Shield className="w-5 h-5 text-primary" />
                <span>{locale === 'bn' ? 'অ্যাডমিন কনসোল' : 'Admin Console'}</span>
              </Link>
            )}
          </div>
        )}
      </nav>

      <div className="p-4 border-t border-default space-y-1">
        <Link
          href="/"
          onClick={() => setIsMobileSidebarOpen(false)}
          className="flex items-center gap-3 rounded-xl px-4 py-2.5 text-sm text-body-muted hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-all"
        >
          <Home className="w-5 h-5" />
          <span>{locale === 'bn' ? 'হোম পেজ' : 'Back to Home'}</span>
        </Link>
        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-3 rounded-xl px-4 py-2.5 text-sm text-body-muted hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/30 transition-all"
        >
          <LogOut className="w-5 h-5" />
          <span>{locale === 'bn' ? 'লগআউট' : 'Sign Out'}</span>
        </button>
      </div>
    </>
  );

  return (
    <div className="flex min-h-screen bg-page-subtle dark:bg-page">
      <aside className="hidden lg:flex w-sidebar bg-card border-r border-default flex-col shadow-sm">
        <SidebarContent />
      </aside>

      {isMobileSidebarOpen && (
        <div
          className="fixed inset-0 bg-neutral-900/50 dark:bg-neutral-950/70 backdrop-blur-sm z-modal-backdrop lg:hidden"
          onClick={() => setIsMobileSidebarOpen(false)}
        />
      )}

      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-modal w-72 bg-card border-r border-default flex flex-col shadow-xl lg:hidden transition-transform duration-300 ease-out',
          isMobileSidebarOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        <button
          onClick={() => setIsMobileSidebarOpen(false)}
          className="absolute top-4 right-4 p-2 rounded-full hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
          aria-label="Close sidebar"
        >
          <X className="w-5 h-5 text-body-muted" />
        </button>
        <SidebarContent />
      </aside>

      <div className="flex-1 flex flex-col h-screen overflow-hidden">
        <header
          className={cn(
            'bg-card border-b border-default px-4 sm:px-6 py-3 sm:py-4 shadow-sm transition-transform duration-300 ease-out z-header',
            'lg:relative lg:shrink-0 fixed top-0 left-0 right-0',
            'lg:rounded-none rounded-b-2xl',
            !isHeaderVisible && 'lg:translate-y-0 -translate-y-full'
          )}
        >
          <div className="flex items-center justify-between gap-2 sm:gap-4">
            <div className="flex items-center gap-2 sm:gap-4 min-w-0">
              <Link href="/" className="lg:hidden shrink-0">
                <div className="relative w-8 h-8 hover:scale-105 transition-transform">
                  <Image src="/logo.png" alt="Tumio Parbe" fill className="object-contain" sizes="32px" />
                </div>
              </Link>
              <h2 className="font-bold text-lg sm:text-xl lg:text-2xl text-heading truncate">{pageTitle}</h2>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
              <LanguageSwitch />
              {user && (
                <Link
                  href="/dashboard/profile"
                  className="flex items-center gap-2 p-1.5 sm:px-3 sm:py-1.5 rounded-xl hover:bg-primary/10 transition-all group"
                  title="Profile & Devices"
                >
                  <div className="h-8 w-8 rounded-full bg-primary-100 dark:bg-primary-900/30 flex items-center justify-center">
                    <UserCircle className="h-5 w-5 text-primary" />
                  </div>
                  <span className="text-sm font-medium hidden md:block text-heading max-w-[120px] truncate">
                    {user.name}
                  </span>
                </Link>
              )}
              <LightDarkSwitch />
              <button
                onClick={() => setIsMobileSidebarOpen((v) => !v)}
                className="lg:hidden p-2 rounded-xl hover:bg-primary/10 transition-colors"
                aria-label="Open navigation menu"
              >
                <Menu className="w-6 h-6 text-heading" />
              </button>
            </div>
          </div>
        </header>

        <main
          ref={mainRef}
          className="flex-1 overflow-y-auto p-4 sm:p-6 pt-20 sm:pt-24 lg:pt-6 pb-20 lg:pb-6 bg-page-subtle dark:bg-page"
        >
          {children}
        </main>

        <nav className="lg:hidden fixed bottom-0 left-0 right-0 bg-card border-t border-default shadow-[0_-4px_20px_rgba(0,0,0,0.08)] z-sticky rounded-t-2xl overflow-hidden">
          <div className="flex items-stretch">
            {bottomNavLinks.map((link) => {
              const isActive = pathname === link.href;
              const Icon = link.icon;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={cn(
                    'flex-1 flex flex-col items-center justify-center py-2.5 transition-colors',
                    getBottomNavColorClasses(link.color, isActive)
                  )}
                >
                  <Icon className="w-5 h-5" strokeWidth={isActive ? 2.5 : 1.75} />
                  <span className="text-[11px] font-medium mt-0.5">{link.shortLabel}</span>
                </Link>
              );
            })}
          </div>
          <div className="h-safe-area-inset-bottom bg-card" />
        </nav>
      </div>
    </div>
  );
}
