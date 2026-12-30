'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import {
  Bell,
  FolderOpen,
  LayoutDashboard,
  Shield,
} from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';
import { useI18n } from '@/i18n/provider';
import { PortalShell, type PortalNavLink } from '@/components/shared/portal-shell';

export default function TeacherLayout({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const { locale } = useI18n();
  const pathname = usePathname();

  const navLinks: PortalNavLink[] = [
    {
      href: '/teacher',
      label: locale === 'bn' ? 'আমার ব্যাচ ও ক্লাস' : 'My Batches',
      shortLabel: locale === 'bn' ? 'ব্যাচ' : 'Batches',
      icon: LayoutDashboard,
      accent: 'sky',
      exact: true,
    },
    {
      href: '/teacher/resources',
      label: locale === 'bn' ? 'রিসোর্সসমূহ' : 'Resources',
      shortLabel: locale === 'bn' ? 'রিসোর্স' : 'Resources',
      icon: FolderOpen,
      accent: 'lavender',
    },
    {
      href: '/teacher/announcements',
      label: locale === 'bn' ? 'ঘোষণা / নোটিশ' : 'Announcements',
      shortLabel: locale === 'bn' ? 'নোটিশ' : 'Notices',
      icon: Bell,
      accent: 'emerald',
    },
  ];

  const extraLinks: PortalNavLink[] =
    user?.role === 'admin'
      ? [
          {
            href: '/admin',
            label: locale === 'bn' ? 'অ্যাডমিন প্যানেল' : 'Admin Panel',
            icon: Shield,
            accent: 'bubblegum',
          },
        ]
      : [];

  const pageTitle = (() => {
    if (pathname?.startsWith('/teacher/batches/'))
      return locale === 'bn' ? 'ব্যাচ ও হাজিরা' : 'Batch & Attendance';
    const match = navLinks.find((l) =>
      l.exact ? pathname === l.href : pathname?.startsWith(l.href)
    );
    return match?.label || (locale === 'bn' ? 'টিচার পোর্টাল' : 'Teacher Portal');
  })();

  return (
    <PortalShell
      portalName="তুমিও পারবে"
      portalBadge={locale === 'bn' ? 'টিচার পোর্টাল' : 'Teacher Portal'}
      homeHref="/teacher"
      pageTitle={pageTitle}
      navLinks={navLinks}
      extraLinks={extraLinks}
      allowedRoles={['teacher', 'admin']}
      accentTheme="teacher"
    >
      {children}
    </PortalShell>
  );
}
