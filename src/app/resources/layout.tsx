'use client';

import React from 'react';
import { useAuth } from '@/hooks/use-auth';
import AdminLayout from '@/app/admin/layout';
import TeacherLayout from '@/app/teacher/layout';
import DashboardLayout from '@/app/dashboard/layout';

export default function ResourcesLayout({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();

  if (user?.role === 'admin') {
    return <AdminLayout>{children}</AdminLayout>;
  }
  if (user?.role === 'teacher') {
    return <TeacherLayout>{children}</TeacherLayout>;
  }
  return <DashboardLayout>{children}</DashboardLayout>;
}
