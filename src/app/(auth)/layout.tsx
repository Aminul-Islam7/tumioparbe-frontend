import React from 'react';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main
      className="relative flex min-h-[calc(100vh-4.5rem)] flex-1 items-center justify-center px-4 py-10 sm:py-14"
      style={{ background: 'var(--tp-auth-bg)' }}
    >
      <div className="w-full max-w-[460px]">{children}</div>
    </main>
  );
}
