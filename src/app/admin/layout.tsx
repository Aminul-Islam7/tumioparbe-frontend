'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import {
  Activity,
  BookOpen,
  CreditCard,
  Crown,
  FileSpreadsheet,
  FolderOpen,
  GraduationCap,
  LayoutDashboard,
  Mail,
  MessageSquare,
  Settings,
  Tag,
  Users,
} from 'lucide-react';
import { useI18n } from '@/i18n/provider';
import { PortalShell, type PortalNavLink } from '@/components/shared/portal-shell';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { locale } = useI18n();
  const pathname = usePathname();

  const navLinks: PortalNavLink[] = [
    {
      href: '/admin',
      label: locale === 'bn' ? 'ওভারভিউ' : 'Overview',
      shortLabel: locale === 'bn' ? 'ওভারভিউ' : 'Home',
      icon: LayoutDashboard,
      accent: 'bubblegum',
      exact: true,
    },
    {
      href: '/admin/courses',
      label: locale === 'bn' ? 'কোর্স ও ব্যাচ' : 'Courses',
      shortLabel: locale === 'bn' ? 'কোর্স' : 'Courses',
      icon: BookOpen,
      accent: 'sky',
    },
    {
      href: '/admin/resources',
      label: locale === 'bn' ? 'রিসোর্সসমূহ' : 'Resources',
      icon: FolderOpen,
      accent: 'lavender',
    },
    {
      href: '/admin/students',
      label: locale === 'bn' ? 'শিক্ষার্থীরা' : 'Students',
      shortLabel: locale === 'bn' ? 'শিক্ষার্থী' : 'Students',
      icon: GraduationCap,
      accent: 'lavender',
    },
    {
      href: '/admin/users',
      label: locale === 'bn' ? 'ইউজার ও রোল' : 'Users',
      icon: Users,
      accent: 'tangerine',
    },
    {
      href: '/admin/enrollments',
      label: locale === 'bn' ? 'এনরোলমেন্ট' : 'Enrollments',
      icon: GraduationCap,
      accent: 'bubblegum',
    },
    {
      href: '/admin/payments',
      label: locale === 'bn' ? 'পেমেন্ট ও রিকভারি' : 'Payments',
      shortLabel: locale === 'bn' ? 'পেমেন্ট' : 'Pay',
      icon: CreditCard,
      accent: 'emerald',
    },
    {
      href: '/admin/coupons',
      label: locale === 'bn' ? 'কুপন' : 'Coupons',
      icon: Tag,
      accent: 'amber',
    },
    {
      href: '/admin/memberships',
      label: locale === 'bn' ? 'মেম্বারশিপ' : 'Memberships',
      icon: Crown,
      accent: 'tangerine',
    },
    {
      href: '/admin/forms',
      label: locale === 'bn' ? 'ইভেন্ট ও ফর্ম' : 'Forms & Events',
      icon: FileSpreadsheet,
      accent: 'sky',
    },
    {
      href: '/admin/activity',
      label: locale === 'bn' ? 'অ্যাক্টিভিটি লগ' : 'Activity Log',
      icon: Activity,
      accent: 'neutral',
    },
    {
      href: '/admin/sms',
      label: locale === 'bn' ? 'SMS সেন্টার' : 'SMS',
      icon: MessageSquare,
      accent: 'rose',
    },
    {
      href: '/admin/emails',
      label: locale === 'bn' ? 'ইমেইল সেটিংস' : 'Emails',
      icon: Mail,
      accent: 'sky',
    },
    {
      href: '/admin/settings',
      label: locale === 'bn' ? 'সেটিংস' : 'Settings',
      icon: Settings,
      accent: 'neutral',
    },
  ];

  const extraLinks: PortalNavLink[] = [
    {
      href: '/teacher',
      label: locale === 'bn' ? 'টিচার পোর্টাল' : 'Teacher Portal',
      icon: GraduationCap,
      accent: 'sky',
    },
    {
      href: '/dashboard',
      label: locale === 'bn' ? 'প্যারেন্ট ভিউ' : 'Parent View',
      icon: LayoutDashboard,
      accent: 'bubblegum',
    },
  ];

  const pageTitle = (() => {
    if (pathname?.includes('/batches/')) return locale === 'bn' ? 'ব্যাচ ম্যানেজমেন্ট' : 'Batch';
    if (pathname?.startsWith('/admin/students/'))
      return locale === 'bn' ? 'শিক্ষার্থীর বিস্তারিত' : 'Student Details';
    if (pathname?.startsWith('/admin/users/'))
      return locale === 'bn' ? 'ইউজারের বিস্তারিত' : 'User Details';
    const match = navLinks.find((l) =>
      l.exact ? pathname === l.href : pathname?.startsWith(l.href)
    );
    return match?.label || (locale === 'bn' ? 'অ্যাডমিন প্যানেল' : 'Admin Panel');
  })();

  return (
    <PortalShell
      portalName="তুমিও পারবে"
      portalBadge={locale === 'bn' ? 'অ্যাডমিন প্যানেল' : 'Admin Panel'}
      homeHref="/admin"
      pageTitle={pageTitle}
      navLinks={navLinks}
      extraLinks={extraLinks}
      bottomLinks={[navLinks[0], navLinks[1], navLinks[3], navLinks[6]]}
      allowedRoles={['admin']}
      accentTheme="admin"
    >
      {children}
    </PortalShell>
  );
}
