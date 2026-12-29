'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  BookOpen,
  GraduationCap,
  CreditCard,
  Users,
  Tag,
  FileSpreadsheet,
  MessageSquare,
  Mail,
  Settings,
} from 'lucide-react';
import { useI18n } from '@/i18n/provider';
import { cn } from '@/lib/utils';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { t } = useI18n();
  const pathname = usePathname();

  const links = [
    { href: '/admin', label: t.admin.overview, icon: LayoutDashboard, exact: true },
    { href: '/admin/courses', label: t.admin.courses, icon: BookOpen },
    { href: '/admin/enrollments', label: t.admin.enrollments, icon: GraduationCap },
    { href: '/admin/payments', label: t.admin.payments, icon: CreditCard },
    { href: '/admin/users', label: t.admin.users, icon: Users },
    { href: '/admin/coupons', label: t.admin.coupons, icon: Tag },
    { href: '/admin/forms', label: t.admin.forms, icon: FileSpreadsheet },
    { href: '/admin/sms', label: t.admin.smsCenter, icon: MessageSquare },
    { href: '/admin/emails', label: t.admin.emailSettings, icon: Mail },
    { href: '/admin/settings', label: t.admin.settings, icon: Settings },
  ];

  return (
    <div className="container mx-auto max-w-7xl px-4 py-6">
      <div className="flex flex-col gap-6 lg:flex-row">
        <aside className="lg:w-56 shrink-0">
          <div className="flex gap-1.5 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible lg:pb-0">
            {links.map((item) => {
              const Icon = item.icon;
              const active = item.exact
                ? pathname === item.href
                : pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    'flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition-colors',
                    active
                      ? 'bg-primary text-primary-foreground shadow-sm'
                      : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        </aside>
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </div>
  );
}
