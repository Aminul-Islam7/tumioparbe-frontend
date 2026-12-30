import React from 'react';
import { redirect } from 'next/navigation';
import { getCurrentSession } from '@/lib/auth/session';

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  let redirectTarget: string | null = null;
  try {
    const session = await getCurrentSession();
    if (session?.user) {
      if (session.user.role === 'admin') redirectTarget = '/admin';
      else if (session.user.role === 'teacher') redirectTarget = '/teacher';
      else redirectTarget = '/dashboard';
    }
  } catch {
    redirectTarget = null;
  }

  if (redirectTarget) {
    redirect(redirectTarget);
  }

  return (
    <main
      className="relative flex min-h-[calc(100vh-4.5rem)] flex-1 items-center justify-center px-4 py-10 sm:py-14"
      style={{ background: 'var(--tp-auth-bg)' }}
    >
      <div className="w-full max-w-[460px]">{children}</div>
    </main>
  );
}
