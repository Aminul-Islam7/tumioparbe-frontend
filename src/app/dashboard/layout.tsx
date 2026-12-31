'use client';

import React, { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import {
    BookOpen,
    CreditCard,
    Crown,
    FolderOpen,
    GraduationCap,
    LayoutDashboard,
    Shield,
    Users,
} from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';
import { useI18n } from '@/i18n/provider';
import { PortalShell, type PortalNavLink } from '@/components/shared/portal-shell';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
    const { user } = useAuth();
    const { locale } = useI18n();
    const pathname = usePathname();
    const router = useRouter();

    const isSelfLearner = user?.accountType === 'self';

    useEffect(() => {
        if (isSelfLearner && pathname?.startsWith('/dashboard/students')) {
            router.replace('/dashboard');
        }
    }, [isSelfLearner, pathname, router]);

    const navLinks: PortalNavLink[] = [
        {
            href: '/dashboard',
            label: locale === 'bn' ? 'ক্লাসরুম ও ড্যাশবোর্ড' : 'Dashboard',
            shortLabel: locale === 'bn' ? 'ড্যাশবোর্ড' : 'Home',
            icon: LayoutDashboard,
            accent: 'bubblegum',
            exact: true,
        },
        {
            href: '/dashboard/courses',
            label: locale === 'bn' ? 'কোর্স' : 'Courses',
            shortLabel: locale === 'bn' ? 'কোর্স' : 'Courses',
            icon: BookOpen,
            accent: 'sky',
        },
        {
            href: '/dashboard/resources',
            label: locale === 'bn' ? 'রিসোর্স' : 'Resources',
            shortLabel: locale === 'bn' ? 'রিসোর্স' : 'Resources',
            icon: FolderOpen,
            accent: 'lavender',
        },
        {
            href: '/dashboard/payments',
            label: locale === 'bn' ? 'পেমেন্ট ও রিসিট' : 'Payments',
            shortLabel: locale === 'bn' ? 'পেমেন্ট' : 'Payments',
            icon: CreditCard,
            accent: 'tangerine',
        },
        ...(!isSelfLearner
            ? [
                  {
                      href: '/dashboard/students',
                      label: locale === 'bn' ? 'সন্তান / শিক্ষার্থী' : 'My Children',
                      shortLabel: locale === 'bn' ? 'শিক্ষার্থী' : 'Children',
                      icon: Users,
                      accent: 'lavender' as const,
                  },
              ]
            : []),
        {
            href: '/dashboard/memberships',
            label: locale === 'bn' ? 'মেম্বারশিপ' : 'Memberships',
            shortLabel: locale === 'bn' ? 'মেম্বারশিপ' : 'Member',
            icon: Crown,
            accent: 'amber',
        },
    ];

    const extraLinks: PortalNavLink[] = [];
    if (user?.role === 'teacher' || user?.role === 'admin') {
        extraLinks.push({
            href: '/teacher',
            label: locale === 'bn' ? 'টিচার পোর্টাল' : 'Teacher Portal',
            icon: GraduationCap,
            accent: 'sky',
        });
    }
    if (user?.role === 'admin') {
        extraLinks.push({
            href: '/admin',
            label: locale === 'bn' ? 'অ্যাডমিন প্যানেল' : 'Admin Panel',
            icon: Shield,
            accent: 'bubblegum',
        });
    }

    const pageTitle = (() => {
        if (pathname?.startsWith('/dashboard/classrooms')) {
            return locale === 'bn' ? 'ক্লাসরুম' : 'Classroom';
        }
        const map: Record<string, string> = {
            '/dashboard': locale === 'bn' ? 'ওভারভিউ' : 'Overview',
            '/dashboard/account': locale === 'bn' ? 'অ্যাকাউন্ট' : 'Account',
            '/dashboard/profile': locale === 'bn' ? 'অ্যাকাউন্ট' : 'Account',
            '/dashboard/students': locale === 'bn' ? 'সন্তান / শিক্ষার্থী' : 'My Children',
            '/dashboard/courses': locale === 'bn' ? 'কোর্স' : 'Courses',
            '/dashboard/resources': locale === 'bn' ? 'রিসোর্স' : 'Resources',
            '/dashboard/enroll': locale === 'bn' ? 'ভর্তি ও পেমেন্ট' : 'Enrollment',
            '/dashboard/payments': locale === 'bn' ? 'পেমেন্ট ও রিসিট' : 'Payments',
            '/dashboard/memberships': locale === 'bn' ? 'মেম্বারশিপ' : 'Memberships',
        };
        return map[pathname ?? ''] || (locale === 'bn' ? 'ড্যাশবোর্ড' : 'Dashboard');
    })();

    return (
        <PortalShell
            portalName="তুমিও পারবে"
            portalBadge={
                isSelfLearner
                    ? locale === 'bn'
                        ? 'শিক্ষার্থী পোর্টাল'
                        : 'Learner Portal'
                    : locale === 'bn'
                      ? 'অভিভাবক পোর্টাল'
                      : 'Parent Portal'
            }
            homeHref="/dashboard"
            pageTitle={pageTitle}
            navLinks={navLinks}
            extraLinks={extraLinks}
            accentTheme="parent"
        >
            {children}
        </PortalShell>
    );
}
